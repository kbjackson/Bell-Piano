"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { TenantKind } from "@prisma/client";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/context";
import { audit } from "@/lib/audit";
import { parseDollars, formatCents } from "@/lib/billing/money";
import { syncTierToStripe } from "@/lib/billing/tiers";
import { billingErrorMessage } from "@/lib/billing/errors";
import { cancelSubscription, changePlan, compAccount, currentSubscription, endComp, linkStripeSubscription } from "@/lib/billing/subscriptions";
import { TRIAL_DAYS } from "@/lib/plans";

async function admin() {
  const ctx = await requireContext();
  if (!ctx.user.isSuperAdmin) redirect("/dashboard");
  return ctx;
}
const go = (path: string, key: "ok" | "error", msg: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(msg)}`);

// ---------- Subscription levels ----------

const KINDS = ["INDIVIDUAL", "FAMILY", "TEACHER", "STUDIO", "SCHOOL"] as const satisfies readonly TenantKind[];

function readTier(formData: FormData, back: string) {
  const f = Object.fromEntries(formData);
  const p = z
    .object({
      name: z.string().trim().min(2, "Give the level a name.").max(80),
      code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_]{2,40}$/, "Code: 2–40 capital letters, digits or _.").optional(),
      description: z.string().trim().max(500).optional(),
      kind: z.enum(KINDS),
      rank: z.coerce.number().int().min(0).max(1000),
      seats: z.coerce.number().int().min(1, "Allow at least 1 seat.").max(100000),
      storageLimitMb: z.coerce.number().int().min(100).max(10_000_000),
    })
    .safeParse(f);
  if (!p.success) return go(back, "error", p.error.issues[0].message);
  const monthly = parseDollars(f.monthlyPrice);
  if (monthly === null) return go(back, "error", "Enter a monthly price such as 9.99 (0 for a contact-us level).");
  const annualRaw = String(f.annualPrice ?? "").trim();
  const annual = annualRaw === "" ? null : parseDollars(annualRaw);
  if (annualRaw !== "" && annual === null) return go(back, "error", "Enter an annual price such as 99.90, or leave it blank.");
  const features = String(f.features ?? "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 20);
  return {
    ...p.data,
    description: p.data.description || null,
    monthlyPriceCents: monthly,
    annualPriceCents: annual || null,
    features,
    isActive: f.isActive === "on",
    selfServe: f.selfServe === "on",
    showOnPricing: f.showOnPricing === "on",
  };
}

async function syncNote(tierId: string) {
  try {
    const r = await syncTierToStripe(tierId);
    return r.synced ? " Synced to Stripe." : "";
  } catch (e) {
    return ` Saved here, but the Stripe sync failed (${billingErrorMessage(e)}). Save again to retry.`;
  }
}

export async function createTier(formData: FormData) {
  const ctx = await admin();
  const d = readTier(formData, "/admin/plans");
  if (!d.code) return go("/admin/plans", "error", "Give the level a code, e.g. TEACHER_PLUS.");
  if (await db.planTier.findUnique({ where: { code: d.code } })) return go("/admin/plans", "error", "A level with that code already exists.");
  const tier = await db.planTier.create({ data: { ...d, code: d.code } });
  await audit({ action: "admin.tier_create", actorUserId: ctx.user.id, targetType: "plan_tier", targetId: tier.id, metadata: { code: tier.code } });
  const note = await syncNote(tier.id);
  go(`/admin/plans/${tier.id}`, "ok", `Created ${tier.name}.${note}`);
}

export async function updateTier(formData: FormData) {
  const ctx = await admin();
  const id = String(formData.get("id"));
  const back = `/admin/plans/${id}`;
  const before = await db.planTier.findUniqueOrThrow({ where: { id } });
  const { code: _code, ...d } = readTier(formData, back);
  void _code; // the code is the level's permanent key
  await db.planTier.update({ where: { id }, data: d });
  const priceChanged = before.monthlyPriceCents !== d.monthlyPriceCents || before.annualPriceCents !== d.annualPriceCents;
  await audit({ action: "admin.tier_update", actorUserId: ctx.user.id, targetType: "plan_tier", targetId: id, metadata: { from: { monthly: before.monthlyPriceCents, annual: before.annualPriceCents }, to: { monthly: d.monthlyPriceCents, annual: d.annualPriceCents } } });
  const note = await syncNote(id);
  revalidatePath("/admin/plans");
  go(back, "ok", `Saved.${priceChanged ? " New prices apply to new subscribers and plan changes; current subscribers keep their price." : ""}${note}`);
}

export async function deleteTier(formData: FormData) {
  const ctx = await admin();
  const id = String(formData.get("id"));
  const used = await db.subscription.count({ where: { tierId: id } });
  if (used > 0) return go(`/admin/plans/${id}`, "error", `${used} account${used === 1 ? " uses" : "s use"} this level. Turn off “Offered” instead.`);
  const t = await db.planTier.delete({ where: { id } });
  await audit({ action: "admin.tier_delete", actorUserId: ctx.user.id, targetType: "plan_tier", targetId: id, metadata: { code: t.code } });
  go("/admin/plans", "ok", `Deleted ${t.name}.`);
}

// ---------- Accounts ----------

async function loadSub(tenantId: string, back: string) {
  const sub = await currentSubscription(tenantId);
  if (!sub) return go(back, "error", "This account has no subscription yet.");
  return sub;
}

export async function startSubscription(formData: FormData) {
  const ctx = await admin();
  const tenantId = String(formData.get("tenantId"));
  const back = `/admin/accounts/${tenantId}`;
  const tier = await db.planTier.findUnique({ where: { id: String(formData.get("tierId")) } });
  if (!tier) return go(back, "error", "Choose a level.");
  const existing = await currentSubscription(tenantId);
  if (existing && existing.status !== "CANCELED") return go(back, "error", "This account already has a subscription.");
  const sub = await db.subscription.create({
    data: { tenantId, tierId: tier.id, status: "TRIALING", seatLimit: tier.seats, priceCents: tier.monthlyPriceCents, trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 864e5) },
  });
  await db.subscriptionEvent.create({ data: { tenantId, subscriptionId: sub.id, actorUserId: ctx.user.id, type: "plan_change", summary: `${tier.name} trial started by an administrator` } });
  await audit({ action: "admin.subscription_start", tenantId, actorUserId: ctx.user.id, targetType: "subscription", targetId: sub.id });
  go(back, "ok", `Started a ${TRIAL_DAYS}-day ${tier.name} trial.`);
}

export async function adminChangePlan(formData: FormData) {
  const ctx = await admin();
  const tenantId = String(formData.get("tenantId"));
  const back = `/admin/accounts/${tenantId}`;
  const sub = await loadSub(tenantId, back);
  const tier = await db.planTier.findUnique({ where: { id: String(formData.get("tierId")) } });
  if (!tier) return go(back, "error", "Choose a level.");
  let msg: string;
  try {
    const r = await changePlan({ sub, tier, annual: formData.get("interval") === "year", actorUserId: ctx.user.id, byAdmin: true, prorate: formData.get("prorate") === "on" });
    msg = `${r.summary}. ${r.preview.note}`;
  } catch (e) {
    return go(back, "error", billingErrorMessage(e));
  }
  go(back, "ok", msg);
}

export async function adminComp(formData: FormData) {
  const ctx = await admin();
  const tenantId = String(formData.get("tenantId"));
  const back = `/admin/accounts/${tenantId}`;
  const sub = await loadSub(tenantId, back);
  const until = String(formData.get("endsAt") ?? "").trim();
  const endsAt = until ? new Date(`${until}T23:59:59Z`) : null;
  if (endsAt && Number.isNaN(endsAt.getTime())) return go(back, "error", "That end date isn't valid.");
  const note = String(formData.get("note") ?? "").trim().slice(0, 300);
  try {
    await compAccount({ sub, endsAt, note, actorUserId: ctx.user.id });
  } catch (e) {
    return go(back, "error", billingErrorMessage(e));
  }
  go(back, "ok", endsAt ? `Account comped until ${endsAt.toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" })}.` : "Account comped with no end date.");
}

export async function adminEndComp(formData: FormData) {
  const ctx = await admin();
  const tenantId = String(formData.get("tenantId"));
  const back = `/admin/accounts/${tenantId}`;
  const sub = await loadSub(tenantId, back);
  try {
    await endComp({ sub, actorUserId: ctx.user.id });
  } catch (e) {
    return go(back, "error", billingErrorMessage(e));
  }
  go(back, "ok", "Complimentary access ended.");
}

export async function adminCancel(formData: FormData) {
  const ctx = await admin();
  const tenantId = String(formData.get("tenantId"));
  const back = `/admin/accounts/${tenantId}`;
  const sub = await loadSub(tenantId, back);
  const p = z
    .object({ when: z.enum(["now", "period_end"]), refund: z.enum(["none", "full", "partial"]), reason: z.string().trim().max(500).optional(), confirm: z.literal("on", { message: "Tick the confirmation box to cancel." }) })
    .safeParse(Object.fromEntries(formData));
  if (!p.success) return go(back, "error", p.error.issues[0].message);
  const refundCents = p.data.refund === "partial" ? parseDollars(formData.get("refundAmount")) : null;
  if (p.data.refund === "partial" && !refundCents) return go(back, "error", "Enter the partial refund amount, e.g. 5.00.");
  let msg: string;
  try {
    const r = await cancelSubscription({ sub, when: p.data.when, refund: p.data.refund, refundCents: refundCents ?? undefined, reason: p.data.reason ?? "", actorUserId: ctx.user.id });
    msg = `Subscription cancelled${p.data.when === "now" ? "" : " at period end"}.`;
    if (r.refundCents) msg += r.manualRefund ? ` Refund of ${formatCents(r.refundCents)} recorded. Billing isn't connected to Stripe, so send it by hand.` : ` Refunded ${formatCents(r.refundCents)} through Stripe.`;
  } catch (e) {
    return go(back, "error", billingErrorMessage(e));
  }
  go(back, "ok", msg);
}

export async function adminLinkStripe(formData: FormData) {
  const ctx = await admin();
  const tenantId = String(formData.get("tenantId"));
  const back = `/admin/accounts/${tenantId}`;
  const sub = await loadSub(tenantId, back);
  try {
    await linkStripeSubscription({ sub, stripeSubscriptionId: String(formData.get("stripeSubscriptionId") ?? ""), actorUserId: ctx.user.id });
  } catch (e) {
    return go(back, "error", billingErrorMessage(e));
  }
  go(back, "ok", "Linked to Stripe.");
}
