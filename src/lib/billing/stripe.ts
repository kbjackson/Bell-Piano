import Stripe from "stripe";

/**
 * Stripe client, or null when STRIPE_SECRET_KEY isn't set. Without Stripe,
 * plan changes, comps and cancellations still work and are recorded locally;
 * refunds are logged as "to refund manually".
 */
let client: Stripe | null | undefined;

export function getStripe(): Stripe | null {
  if (client !== undefined) return client;
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  client = key ? new Stripe(key, { appInfo: { name: "Bell Piano Academy" } }) : null;
  return client;
}

export type StripeMode = "off" | "test" | "live";

export function stripeMode(): StripeMode {
  const key = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  if (!key) return "off";
  return key.startsWith("sk_live_") || key.startsWith("rk_live_") ? "live" : "test";
}

export const STRIPE_CURRENCY = "usd";
