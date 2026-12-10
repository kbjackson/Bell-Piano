/**
 * Proration maths used when billing is not connected to Stripe (and for the
 * estimate shown before Stripe returns its own preview). Mirrors Stripe's
 * approach: unused time on the old price is credited, remaining time on the
 * new price is charged, both by the second.
 */
export type ProrationInput = {
  oldCents: number; // price per period on the current plan
  newCents: number; // price per period on the new plan (same period length)
  periodStart: Date;
  periodEnd: Date;
  now?: Date;
};

export type Proration = { creditCents: number; chargeCents: number; netCents: number; fractionRemaining: number };

export function prorate({ oldCents, newCents, periodStart, periodEnd, now = new Date() }: ProrationInput): Proration {
  const total = periodEnd.getTime() - periodStart.getTime();
  if (total <= 0) return { creditCents: 0, chargeCents: 0, netCents: 0, fractionRemaining: 0 };
  const remaining = Math.min(Math.max(periodEnd.getTime() - now.getTime(), 0), total);
  const fractionRemaining = remaining / total;
  const creditCents = Math.round(oldCents * fractionRemaining);
  const chargeCents = Math.round(newCents * fractionRemaining);
  return { creditCents, chargeCents, netCents: chargeCents - creditCents, fractionRemaining };
}

/** Adds one billing period (a month or a year) to a date. */
export function addPeriod(from: Date, annual: boolean): Date {
  const d = new Date(from);
  if (annual) d.setUTCFullYear(d.getUTCFullYear() + 1);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
}

/** Largest refund allowed: what was paid for the period, never negative. */
export function clampRefund(requestedCents: number, paidCents: number): number {
  return Math.max(0, Math.min(Math.round(requestedCents), paidCents));
}
