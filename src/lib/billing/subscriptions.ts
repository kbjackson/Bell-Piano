/**
 * Subscription operations shared by the admin tools (/admin) and the
 * customer's own plan page (/account/plan).
 *
 * With STRIPE_SECRET_KEY set and a subscription linked to Stripe, changes are
 * made in Stripe first and mirrored here. Without Stripe (trials, comps,
 * accounts not yet on Stripe) the same operations are recorded locally and any
 * money movement is logged for the admin to handle by hand.
 */
import type { PlanTier, Prisma, Role, Subscription, TenantKind } from "@prisma/client";
import type Stripe from "stripe";
import { db } from "../db";
import { audit } from "../audit";
import { HttpError } from "../errors";
import type { Ctx } from "../context";
import { getStripe } from "./stripe";
import { addPeriod, clampRefund, prorate } from "./proration";
import { formatCents } from "./money";
import { syncTierToStripe, tierPriceCents, tierStripePriceId } from "./tiers";

export type SubWithTier = Subscription & { tier: PlanTier };

const PAYING: Subscription["status"][] = ["ACTIVE", "PAST_DUE"];

// ---------- Reading state ----------

export function isCompActive(sub: Pick<Subscription, "compedAt" | "compEndsAt">, now = new Date()) {
  return !!sub.compedAt && (!sub.compEndsAt || sub.compEndsAt > now);
}

export function isStripeLinked(sub: Pick<Subscription, "externalSubscriptionId" | "billingProvider">) {
  return sub.billingProvider === "stripe" && !!sub.externalSubscriptionId?.startsWith("sub_") && !!getStripe();
}

export type AccessState = { label: string; detail?: string; tone: "good" | "warn" | "bad" };

export function describeState(sub: SubWithTier, now = new Date()): AccessState {
  const d = (x: Date) => x.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  if (isCompActive(sub, now)) return { label: "Complimentary", detail: sub.compEndsAt ? `until ${d(sub.compEndsAt)}` : "no end date", tone: "good" };
  switch (sub.status) {
    case "TRIALING":
      return { label: "Free trial", detail: sub.trialEndsAt ? `ends ${d(sub.trialEndsAt)}` : undefined, tone: "good" };
    case "ACTIVE":
      if (sub.cancelAtPeriodEnd) return { label: "Cancelling", detail: sub.currentPeriodEnd ? `access ends ${d(sub.currentPeriodEnd)}` : undefined, tone: "warn" };
      return { label: "Active", detail: sub.currentPeriodEnd ? `renews ${d(sub.currentPeriodEnd)}` : undefined, tone: "good" };
    case "PAST_DUE":
      return { label: "Payment overdue", tone: "warn" };
    case "INCOMPLETE":
      return { label: "Incomplete", tone: "warn" };
    case "CANCELED":
      return { label: "Cancelled", detail: sub.canceledAt ? `on ${d(sub.canceledAt)}` : undefined, tone: "bad" };
  }
}

export function currentSubscription(tenantId: string) {
  return db.subscription.findFirst({ where: { tenantId }, include: { tier: true }, orderBy: { createdAt: "desc" } });
}

/** The person who signed the account up (first member), used as the plan owner. */
export async function billingOwnerId(tenantId: string): Promise<string | null> {
  const m = await db.tenantMembership.findFirst({ where: { tenantId }, orderBy: { createdAt: "asc" } });
  return m?.userId ?? null;
}

/**
 * Who may change this account's plan themselves: studio administrators, and
 * on individual/family/teacher accounts the person who signed up.
 */
export async function canManageBilling(ctx: Ctx): Promise<boolean> {
  if (ctx.roles.includes("SCHOOL_ADMIN")) return true;
  return (await billingOwnerId(ctx.tenant.id)) === ctx.user.id;
}

/** Students on the account plus outstanding student invitations. */
export async function seatsInUse(tenantId: string) {
  const [students, pending] = await Promise.all([
    db.studentProfile.count({ where: { tenantId } }),
    db.invitation.count({ where: { tenantId, role: "STUDENT", acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } } }),
  ]);
  return { students, pending, total: students + pending };
}

// ---------- Plan changes ----------

export type ChangePreview = {
  direction: "upgrade" | "downgrade" | "interval" | "same";
  newPriceCents: number | null;
  /** Positive = charged now, negative = credit toward future invoices. */
  dueNowCents: number;
  creditCents: number;
  chargeCents: number;
  basis: "stripe" | "estimate" | "no_charge";
  note: string;
  blocked?: string;
};

function directionOf(sub: SubWithTier, tier: PlanTier, annual: boolean): ChangePreview["direction"] {
  if (tier.id === sub.tierId) return annual === sub.annual ? "same" : "interval";
  if (tier.rank !== sub.tier.rank) return tier.rank > sub.tier.rank ? "upgrade" : "downgrade";
  return tier.monthlyPriceCents >= sub.tier.monthlyPriceCents ? "upgrade" : "downgrade";
}

async function stripeItem(stripe: Stripe, subscriptionId: string) {
  const s = await stripe.subscriptions.retrieve(subscriptionId);
  const item = s.items.data[0];
  if (!item) throw new HttpError(409, "The Stripe subscription has no items.");
  return { s, item };
}

export async function previewPlanChange(sub: SubWithTier, tier: PlanTier, annual: boolean, opts: { prorate?: boolean } = {}): Promise<ChangePreview> {
  const direction = directionOf(sub, tier, annual);
  const newPriceCents = tierPriceCents(tier, annual);
  const base = { direction, newPriceCents, creditCents: 0, chargeCents: 0, dueNowCents: 0 };
  const used = await seatsInUse(sub.tenantId);
  const blocked =
    direction === "same" ? "That is already the current plan."
    : newPriceCents === null ? `${tier.name} has no ${annual ? "annual" : "monthly"} price.`
    : used.students > tier.seats ? `This account has ${used.students} students but ${tier.name} allows ${tier.seats}. Remove students first.`
    : used.total > tier.seats ? `This account has ${used.students} students and ${used.pending} pending invitations, but ${tier.name} allows ${tier.seats}. Revoke invitations first.`
    : sub.status === "CANCELED" ? "This subscription is cancelled."
    : undefined;

  if (isCompActive(sub)) return { ...base, basis: "no_charge", note: "Complimentary account: no charge while the comp lasts.", blocked };
  if (sub.status === "TRIALING" && !isStripeLinked(sub)) return { ...base, basis: "no_charge", note: "No charge during the free trial. The new price applies when the trial ends.", blocked };
  if (opts.prorate === false) return { ...base, basis: "no_charge", note: "No proration: the new price starts at the next renewal.", blocked };

  const stripe = getStripe();
  if (stripe && isStripeLinked(sub) && !blocked) {
    let priceId = tierStripePriceId(tier, annual);
    if (!priceId) priceId = tierStripePriceId((await syncTierToStripe(tier.id)).tier, annual);
    if (priceId) {
      const { s, item } = await stripeItem(stripe, sub.externalSubscriptionId!);
      const preview = await stripe.invoices.createPreview({
        customer: typeof s.customer === "string" ? s.customer : s.customer.id,
        subscription: s.id,
        subscription_details: { items: [{ id: item.id, price: priceId }], proration_behavior: "always_invoice" },
      });
      const proration = preview.lines.data.filter((l) => l.parent?.subscription_item_details?.proration);
      const creditCents = -proration.filter((l) => l.amount < 0).reduce((a, l) => a + l.amount, 0);
      const chargeCents = preview.lines.data.filter((l) => l.amount > 0).reduce((a, l) => a + l.amount, 0);
      return {
        ...base,
        creditCents,
        chargeCents,
        dueNowCents: preview.total,
        basis: "stripe",
        note: preview.total >= 0 ? `${formatCents(preview.total)} will be charged now to the card on file.` : `${formatCents(-preview.total)} will be credited toward future invoices.`,
      };
    }
  }

  // Local estimate (billing not connected to Stripe).
  const oldCents = sub.priceCents ?? tierPriceCents(sub.tier, sub.annual) ?? 0;
  if (!PAYING.includes(sub.status) || !sub.currentPeriodStart || !sub.currentPeriodEnd || newPriceCents === null) {
    return { ...base, basis: "no_charge", note: "No billing period on file, so nothing is prorated. The new price applies from the next bill.", blocked };
  }
  const p = prorate({ oldCents, newCents: newPriceCents, periodStart: sub.currentPeriodStart, periodEnd: sub.currentPeriodEnd });
  // Switching monthly ↔ annual starts a new full period now, like Stripe does.
  const chargeCents = annual !== sub.annual ? newPriceCents : p.chargeCents;
  const dueNowCents = chargeCents - p.creditCents;
  const amount = dueNowCents >= 0 ? `Prorated charge of ${formatCents(dueNowCents)}` : `Prorated credit of ${formatCents(-dueNowCents)}`;
  return {
    ...base,
    creditCents: p.creditCents,
    chargeCents,
    dueNowCents,
    basis: "estimate",
    note: annual !== sub.annual ? `${amount}: a new ${annual ? "yearly" : "monthly"} billing period starts today, less credit for unused time.` : `${amount} for the rest of this billing period.`,
    blocked,
  };
}

/** Gives the plan owner the roles a new account kind needs. Never removes roles. */
async function grantRolesForKind(tx: Prisma.TransactionClient, tenantId: string, userId: string, kind: TenantKind) {
  const roles: Role[] = kind === "TEACHER" ? ["TEACHER"] : kind === "STUDIO" || kind === "SCHOOL" ? ["SCHOOL_ADMIN", "TEACHER"] : [];
  for (const role of roles) {
    await tx.tenantMembership.upsert({ where: { tenantId_userId_role: { tenantId, userId, role } }, update: {}, create: { tenantId, userId, role } });
  }
  if (roles.includes("TEACHER")) {
    await tx.teacherProfile.upsert({ where: { tenantId_userId: { tenantId, userId } }, update: {}, create: { tenantId, userId } });
  }
}

export async function changePlan(input: { sub: SubWithTier; tier: PlanTier; annual: boolean; actorUserId: string; byAdmin: boolean; prorate?: boolean }) {
  const { sub, tier, annual, actorUserId, byAdmin } = input;
  const prorateIt = input.prorate !== false;
  if (!byAdmin) {
    if (!tier.isActive || !tier.selfServe) throw new HttpError(403, `${tier.name} can't be chosen here. Please contact us.`);
    if (isCompActive(sub)) throw new HttpError(409, "Your account is complimentary. Contact us to change plans.");
  }
  const preview = await previewPlanChange(sub, tier, annual, { prorate: prorateIt });
  if (preview.blocked) throw new HttpError(409, preview.blocked);
  const newPriceCents = preview.newPriceCents!;

  const data: Prisma.SubscriptionUncheckedUpdateInput = { tierId: tier.id, annual, seatLimit: tier.seats, priceCents: newPriceCents };
  let externalId: string | undefined;
  const stripe = getStripe();

  if (stripe && isStripeLinked(sub)) {
    let priceId = tierStripePriceId(tier, annual);
    if (!priceId) priceId = tierStripePriceId((await syncTierToStripe(tier.id)).tier, annual);
    if (!priceId) throw new HttpError(409, `${tier.name} has no Stripe price for that interval.`);
    const { item } = await stripeItem(stripe, sub.externalSubscriptionId!);
    const updated = await stripe.subscriptions.update(sub.externalSubscriptionId!, {
      items: [{ id: item.id, price: priceId }],
      proration_behavior: prorateIt && !isCompActive(sub) ? "always_invoice" : "none",
      payment_behavior: "pending_if_incomplete",
      expand: ["latest_invoice"],
    });
    const it = updated.items.data[0];
    if (it) {
      data.currentPeriodStart = new Date(it.current_period_start * 1000);
      data.currentPeriodEnd = new Date(it.current_period_end * 1000);
    }
    const inv = updated.latest_invoice;
    externalId = typeof inv === "string" ? inv : inv?.id;
    if (updated.pending_update) throw new HttpError(402, "The card on file was declined, so the plan wasn't changed. Please update the payment method and try again.");
  } else if (preview.basis === "estimate" && annual !== sub.annual) {
    const now = new Date();
    data.currentPeriodStart = now;
    data.currentPeriodEnd = addPeriod(now, annual);
  }

  const ownerId = (await billingOwnerId(sub.tenantId)) ?? actorUserId;
  const interval = annual ? "annual" : "monthly";
  const summary = `${preview.direction === "upgrade" ? "Upgraded" : preview.direction === "downgrade" ? "Downgraded" : "Switched"} from ${sub.tier.name}${sub.annual ? " (annual)" : ""} to ${tier.name} (${interval}, ${formatCents(newPriceCents)})`;
  await db.$transaction(async (tx) => {
    await tx.subscription.update({ where: { id: sub.id }, data });
    await tx.tenant.update({ where: { id: sub.tenantId }, data: { kind: tier.kind, storageLimitMb: tier.storageLimitMb } });
    await grantRolesForKind(tx, sub.tenantId, ownerId, tier.kind);
    await tx.subscriptionEvent.create({
      data: {
        tenantId: sub.tenantId,
        subscriptionId: sub.id,
        actorUserId,
        type: "plan_change",
        summary: `${summary}${byAdmin ? " by an administrator" : ""}`,
        amountCents: preview.basis === "no_charge" ? null : preview.dueNowCents,
        externalId,
        metadata: { fromTier: sub.tier.code, toTier: tier.code, annual, basis: preview.basis, prorate: prorateIt, note: preview.note },
      },
    });
  });
  await audit({ action: byAdmin ? "admin.subscription_change_plan" : "billing.change_plan", tenantId: sub.tenantId, actorUserId, targetType: "subscription", targetId: sub.id, metadata: { from: sub.tier.code, to: tier.code, annual } });
  return { preview, summary };
}

// ---------- Comps ----------

/**
 * Keeps subscription-granted playbooks in step with the account's access:
 * open-ended while paying, trialing or comped without an end date; until the
 * comp end or period end otherwise; closed once cancelled.
 */
export async function syncEntitlementAccess(tenantId: string) {
  const sub = await currentSubscription(tenantId);
  if (!sub) return;
  const now = new Date();
  const paidOngoing = (sub.status === "ACTIVE" || sub.status === "TRIALING" || sub.status === "PAST_DUE") && !sub.cancelAtPeriodEnd;
  let expiresAt: Date | null;
  if (paidOngoing) expiresAt = null;
  else if (isCompActive(sub, now)) {
    const paidUntil = sub.status !== "CANCELED" && sub.cancelAtPeriodEnd ? sub.currentPeriodEnd : null;
    expiresAt = sub.compEndsAt && paidUntil ? new Date(Math.max(sub.compEndsAt.getTime(), paidUntil.getTime())) : sub.compEndsAt;
  } else if (sub.status !== "CANCELED" && sub.cancelAtPeriodEnd && sub.currentPeriodEnd) expiresAt = sub.currentPeriodEnd;
  else expiresAt = now;

  await db.contentEntitlement.updateMany({ where: { tenantId, source: "subscription" }, data: { expiresAt } });
  // A comped or paying account with no playbooks at all gets Foundations, like a new sign-up.
  if (expiresAt === null || expiresAt > now) {
    const any = await db.contentEntitlement.count({ where: { tenantId } });
    const foundations = any ? null : await db.playbook.findUnique({ where: { slug: "foundations" } });
    if (foundations) await db.contentEntitlement.create({ data: { tenantId, playbookId: foundations.id, source: "subscription", expiresAt } });
  }
}

export async function compAccount(input: { sub: SubWithTier; endsAt: Date | null; note: string; actorUserId: string }) {
  const { sub, endsAt, note, actorUserId } = input;
  if (endsAt && endsAt <= new Date()) throw new HttpError(400, "The comp end date must be in the future.");
  const stripe = getStripe();
  if (stripe && isStripeLinked(sub) && sub.status !== "CANCELED") {
    // Stop charging while comped; Stripe resumes billing on the end date.
    await stripe.subscriptions.update(sub.externalSubscriptionId!, {
      pause_collection: { behavior: "void", ...(endsAt ? { resumes_at: Math.floor(endsAt.getTime() / 1000) } : {}) },
    });
  }
  const summary = `Complimentary access ${endsAt ? `until ${endsAt.toLocaleDateString("en-US", { dateStyle: "medium" })}` : "with no end date"}${note ? `: ${note}` : ""}`;
  await db.$transaction([
    db.subscription.update({ where: { id: sub.id }, data: { compedAt: new Date(), compEndsAt: endsAt, compNote: note || null } }),
    db.subscriptionEvent.create({ data: { tenantId: sub.tenantId, subscriptionId: sub.id, actorUserId, type: "comp_start", summary, metadata: { endsAt: endsAt?.toISOString() ?? null } } }),
  ]);
  await syncEntitlementAccess(sub.tenantId);
  await audit({ action: "admin.subscription_comp", tenantId: sub.tenantId, actorUserId, targetType: "subscription", targetId: sub.id, metadata: { endsAt: endsAt?.toISOString() ?? null } });
}

export async function endComp(input: { sub: SubWithTier; actorUserId: string }) {
  const { sub, actorUserId } = input;
  if (!isCompActive(sub)) throw new HttpError(409, "This account isn't comped.");
  const stripe = getStripe();
  if (stripe && isStripeLinked(sub) && sub.status !== "CANCELED") {
    await stripe.subscriptions.update(sub.externalSubscriptionId!, { pause_collection: "" });
  }
  await db.$transaction([
    db.subscription.update({ where: { id: sub.id }, data: { compEndsAt: new Date() } }),
    db.subscriptionEvent.create({ data: { tenantId: sub.tenantId, subscriptionId: sub.id, actorUserId, type: "comp_end", summary: "Complimentary access ended" } }),
  ]);
  await syncEntitlementAccess(sub.tenantId);
  await audit({ action: "admin.subscription_comp_end", tenantId: sub.tenantId, actorUserId, targetType: "subscription", targetId: sub.id });
}

// ---------- Cancellation and refunds ----------

type LastPayment = { amountCents: number; invoiceId: string; paymentIntent?: string; charge?: string } | null;

async function lastStripePayment(stripe: Stripe, subscriptionId: string): Promise<LastPayment> {
  const invoices = await stripe.invoices.list({ subscription: subscriptionId, status: "paid", limit: 5 });
  const inv = invoices.data.find((i) => i.amount_paid > 0);
  if (!inv?.id) return null;
  const payments = await stripe.invoicePayments.list({ invoice: inv.id, status: "paid", limit: 1 });
  const p = payments.data[0]?.payment;
  const id = (x: string | { id: string } | undefined) => (typeof x === "string" ? x : x?.id);
  return { amountCents: inv.amount_paid, invoiceId: inv.id, paymentIntent: id(p?.payment_intent), charge: id(p?.charge) };
}

/** What can be refunded: the last payment on Stripe, or this period's price when billed locally. */
export async function refundableCents(sub: SubWithTier): Promise<{ cents: number; source: "stripe" | "local" }> {
  const stripe = getStripe();
  if (stripe && isStripeLinked(sub)) return { cents: (await lastStripePayment(stripe, sub.externalSubscriptionId!))?.amountCents ?? 0, source: "stripe" };
  return { cents: PAYING.includes(sub.status) ? sub.priceCents ?? 0 : 0, source: "local" };
}

export async function cancelSubscription(input: {
  sub: SubWithTier;
  when: "now" | "period_end";
  refund: "none" | "full" | "partial";
  refundCents?: number;
  reason: string;
  actorUserId: string;
}) {
  const { sub, when, refund, reason, actorUserId } = input;
  if (sub.status === "CANCELED") throw new HttpError(409, "This subscription is already cancelled.");
  const stripe = getStripe();
  const linked = !!stripe && isStripeLinked(sub);
  const now = new Date();

  // Work out the refund before cancelling so a bad amount stops everything.
  let refundCents = 0;
  let payment: LastPayment = null;
  if (refund !== "none") {
    if (linked) {
      payment = await lastStripePayment(stripe!, sub.externalSubscriptionId!);
      if (!payment) throw new HttpError(409, "There's no paid invoice to refund.");
    }
    const paid = linked ? payment!.amountCents : PAYING.includes(sub.status) ? sub.priceCents ?? 0 : 0;
    if (paid <= 0) throw new HttpError(409, "Nothing has been paid on this subscription, so there's nothing to refund.");
    refundCents = refund === "full" ? paid : clampRefund(input.refundCents ?? 0, paid);
    if (refund === "partial" && (!input.refundCents || input.refundCents <= 0)) throw new HttpError(400, "Enter a refund amount.");
    if (refund === "partial" && input.refundCents! > paid) throw new HttpError(400, `The refund can't be more than the last payment (${formatCents(paid)}).`);
  }

  const data: Prisma.SubscriptionUncheckedUpdateInput = {};
  if (linked) {
    if (when === "now") {
      await stripe!.subscriptions.cancel(sub.externalSubscriptionId!, { prorate: false, invoice_now: false, cancellation_details: { comment: reason.slice(0, 500) || undefined } });
    } else {
      await stripe!.subscriptions.update(sub.externalSubscriptionId!, { cancel_at_period_end: true, cancellation_details: { comment: reason.slice(0, 500) || undefined } });
    }
  }
  if (when === "now" || sub.status === "TRIALING" || !sub.currentPeriodEnd) {
    Object.assign(data, { status: "CANCELED", canceledAt: now, cancelAtPeriodEnd: false });
  } else {
    Object.assign(data, { cancelAtPeriodEnd: true, canceledAt: now });
  }
  if (isCompActive(sub, now)) data.compEndsAt = now;

  let refundId: string | undefined;
  if (refundCents > 0 && linked && payment) {
    const r = await stripe!.refunds.create({
      ...(payment.paymentIntent ? { payment_intent: payment.paymentIntent } : { charge: payment.charge }),
      amount: refundCents,
      reason: "requested_by_customer",
      metadata: { tenantId: sub.tenantId, subscriptionId: sub.id },
    });
    refundId = r.id;
  }

  const whenText = data.status === "CANCELED" ? "immediately" : `at the end of the billing period`;
  await db.$transaction(async (tx) => {
    await tx.subscription.update({ where: { id: sub.id }, data });
    await tx.subscriptionEvent.create({
      data: { tenantId: sub.tenantId, subscriptionId: sub.id, actorUserId, type: "cancel", summary: `Subscription cancelled ${whenText}${reason ? `: ${reason}` : ""}`, metadata: { when } },
    });
    if (refundCents > 0) {
      await tx.subscriptionEvent.create({
        data: {
          tenantId: sub.tenantId,
          subscriptionId: sub.id,
          actorUserId,
          type: "refund",
          summary: linked ? `${refund === "full" ? "Full" : "Partial"} refund of ${formatCents(refundCents)} issued through Stripe` : `${refund === "full" ? "Full" : "Partial"} refund of ${formatCents(refundCents)} recorded. Billing isn't connected to Stripe, so issue it by hand.`,
          amountCents: -refundCents,
          externalId: refundId,
          metadata: { manual: !linked, invoiceId: payment?.invoiceId ?? null },
        },
      });
    }
  });
  await syncEntitlementAccess(sub.tenantId);
  await audit({ action: "admin.subscription_cancel", tenantId: sub.tenantId, actorUserId, targetType: "subscription", targetId: sub.id, metadata: { when, refund, refundCents, refundId: refundId ?? null } });
  return { refundCents, refundId, manualRefund: refundCents > 0 && !linked };
}

// ---------- Linking an existing Stripe subscription ----------

const STRIPE_STATUS: Record<string, Subscription["status"]> = {
  trialing: "TRIALING",
  active: "ACTIVE",
  past_due: "PAST_DUE",
  unpaid: "PAST_DUE",
  canceled: "CANCELED",
  incomplete: "INCOMPLETE",
  incomplete_expired: "CANCELED",
  paused: "ACTIVE",
};

/** Attaches a Stripe subscription (sub_…) to an account and copies its plan, price and dates. */
export async function linkStripeSubscription(input: { sub: SubWithTier; stripeSubscriptionId: string; actorUserId: string }) {
  const stripe = getStripe();
  if (!stripe) throw new HttpError(409, "Stripe isn't configured (STRIPE_SECRET_KEY).");
  const id = input.stripeSubscriptionId.trim();
  if (!/^sub_[A-Za-z0-9]+$/.test(id)) throw new HttpError(400, "That doesn't look like a Stripe subscription id (sub_…).");
  const clash = await db.subscription.findUnique({ where: { externalSubscriptionId: id } });
  if (clash && clash.id !== input.sub.id) throw new HttpError(409, "That Stripe subscription is already linked to another account.");
  const s = await stripe.subscriptions.retrieve(id, { expand: ["items.data.price.product"] });
  const item = s.items.data[0];
  const product = item?.price.product;
  const tierId = product && typeof product !== "string" && !("deleted" in product && product.deleted) ? product.metadata?.tierId : undefined;
  const tier = tierId ? await db.planTier.findUnique({ where: { id: tierId } }) : null;
  await db.$transaction([
    db.subscription.update({
      where: { id: input.sub.id },
      data: {
        billingProvider: "stripe",
        externalSubscriptionId: id,
        externalCustomerId: typeof s.customer === "string" ? s.customer : s.customer.id,
        status: STRIPE_STATUS[s.status] ?? "ACTIVE",
        cancelAtPeriodEnd: s.cancel_at_period_end,
        trialEndsAt: s.trial_end ? new Date(s.trial_end * 1000) : null,
        ...(item ? { currentPeriodStart: new Date(item.current_period_start * 1000), currentPeriodEnd: new Date(item.current_period_end * 1000), priceCents: item.price.unit_amount, annual: item.price.recurring?.interval === "year" } : {}),
        ...(tier ? { tierId: tier.id, seatLimit: tier.seats } : {}),
      },
    }),
    db.subscriptionEvent.create({
      data: { tenantId: input.sub.tenantId, subscriptionId: input.sub.id, actorUserId: input.actorUserId, type: "link_stripe", summary: `Linked to Stripe subscription ${id}${tier ? "" : " (its product isn't a Bell Piano Academy level, so the plan was left as is)"}`, externalId: id },
    }),
  ]);
  await syncEntitlementAccess(input.sub.tenantId);
  await audit({ action: "admin.subscription_link_stripe", tenantId: input.sub.tenantId, actorUserId: input.actorUserId, targetType: "subscription", targetId: input.sub.id, metadata: { stripeSubscriptionId: id } });
}
