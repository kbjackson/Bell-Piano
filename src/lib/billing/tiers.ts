import type { PlanTier } from "@prisma/client";
import { db } from "../db";
import { getStripe, STRIPE_CURRENCY } from "./stripe";

export function tierPriceCents(tier: Pick<PlanTier, "monthlyPriceCents" | "annualPriceCents">, annual: boolean): number | null {
  return annual ? tier.annualPriceCents : tier.monthlyPriceCents;
}

export function tierStripePriceId(tier: PlanTier, annual: boolean): string | null {
  return annual ? tier.stripeAnnualPriceId : tier.stripeMonthlyPriceId;
}

/** Tiers in upgrade order (lowest first). */
export function listTiers(opts: { activeOnly?: boolean } = {}) {
  return db.planTier.findMany({ where: opts.activeOnly ? { isActive: true } : undefined, orderBy: [{ rank: "asc" }, { monthlyPriceCents: "asc" }] });
}

export function tierByCode(code: string) {
  return db.planTier.findUnique({ where: { code } });
}

/**
 * Mirrors a tier to Stripe: one Product per tier and one recurring Price per
 * interval. Stripe prices can't be edited, so when an amount changes a new
 * Price is created and the old one archived. Subscribers already on the old
 * price keep it until their plan is changed. No-op when Stripe isn't set up.
 */
export async function syncTierToStripe(tierId: string): Promise<{ synced: boolean; tier: PlanTier }> {
  const stripe = getStripe();
  let tier = await db.planTier.findUniqueOrThrow({ where: { id: tierId } });
  if (!stripe) return { synced: false, tier };

  const productData = {
    name: `Bell Piano Academy · ${tier.name}`,
    description: tier.description || undefined,
    active: tier.isActive,
    metadata: { tierId: tier.id, tierCode: tier.code },
  };
  let productId = tier.stripeProductId;
  if (productId) await stripe.products.update(productId, { ...productData, description: tier.description || "" });
  else productId = (await stripe.products.create(productData)).id;

  async function ensurePrice(currentId: string | null, cents: number | null, interval: "month" | "year"): Promise<string | null> {
    if (currentId) {
      const existing = await stripe!.prices.retrieve(currentId);
      if (cents && existing.unit_amount === cents && existing.recurring?.interval === interval && existing.currency === STRIPE_CURRENCY) {
        if (!existing.active) await stripe!.prices.update(currentId, { active: true });
        return currentId;
      }
      if (existing.active) await stripe!.prices.update(currentId, { active: false });
    }
    if (!cents) return null; // no price (e.g. custom-quoted level)
    const created = await stripe!.prices.create({
      product: productId!,
      currency: STRIPE_CURRENCY,
      unit_amount: cents,
      recurring: { interval },
      metadata: { tierId: tier.id, tierCode: tier.code },
    });
    return created.id;
  }

  const stripeMonthlyPriceId = await ensurePrice(tier.stripeMonthlyPriceId, tier.monthlyPriceCents, "month");
  const stripeAnnualPriceId = await ensurePrice(tier.stripeAnnualPriceId, tier.annualPriceCents, "year");
  tier = await db.planTier.update({ where: { id: tier.id }, data: { stripeProductId: productId, stripeMonthlyPriceId, stripeAnnualPriceId } });
  return { synced: true, tier };
}

/** Finds the tier and interval a Stripe price belongs to. */
export async function tierForStripePrice(priceId: string): Promise<{ tier: PlanTier; annual: boolean } | null> {
  const tier = await db.planTier.findFirst({ where: { OR: [{ stripeMonthlyPriceId: priceId }, { stripeAnnualPriceId: priceId }] } });
  if (!tier) return null;
  return { tier, annual: tier.stripeAnnualPriceId === priceId };
}
