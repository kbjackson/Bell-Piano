import { db } from "./db";
import { hashPassword } from "./auth";
import { TRIAL_DAYS, SIGNUP_TIER_CODE } from "./plans";
import { audit } from "./audit";

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "account";
}

/**
 * Self-service signup for an independent student: creates a private
 * INDIVIDUAL tenant, student profile, trial subscription and Foundations
 * entitlement in one transaction.
 */
export async function createIndividualAccount(input: { name: string; email: string; password: string }) {
  const email = input.email.toLowerCase().trim();
  if (await db.user.findUnique({ where: { email } })) throw new Error("An account with that email already exists.");
  const passwordHash = await hashPassword(input.password);
  const foundations = await db.playbook.findUnique({ where: { slug: "foundations" } });
  const tier = await db.planTier.findUnique({ where: { code: SIGNUP_TIER_CODE } });
  if (!tier) throw new Error("Sign-ups are unavailable right now. Please try again later.");
  const slug = `${slugify(input.name)}-${Math.random().toString(36).slice(2, 7)}`;

  return db.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { email, name: input.name.trim(), passwordHash } });
    const tenant = await tx.tenant.create({ data: { slug, name: input.name.trim(), kind: tier.kind, storageLimitMb: tier.storageLimitMb } });
    await tx.tenantMembership.create({ data: { tenantId: tenant.id, userId: user.id, role: "STUDENT" } });
    await tx.studentProfile.create({ data: { tenantId: tenant.id, userId: user.id, displayName: user.name } });
    await tx.subscription.create({
      data: { tenantId: tenant.id, tierId: tier.id, status: "TRIALING", seatLimit: tier.seats, priceCents: tier.monthlyPriceCents, trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 864e5) },
    });
    if (foundations) await tx.contentEntitlement.create({ data: { tenantId: tenant.id, playbookId: foundations.id, source: "subscription" } });
    await audit({ action: "account.signup", tenantId: tenant.id, actorUserId: user.id });
    return { user, tenant };
  });
}
