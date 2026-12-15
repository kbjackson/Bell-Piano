import Link from "next/link";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { Flash } from "@/components/Flash";
import { formatCents } from "@/lib/billing/money";
import { tierPriceCents } from "@/lib/billing/tiers";
import { stripeMode } from "@/lib/billing/stripe";
import { billingOwnerId, canManageBilling, currentSubscription, describeState, isCompActive } from "@/lib/billing/subscriptions";
import { COUNTRIES, describeCard, fmtDate } from "@/lib/profile";
import { updateBillingProfile } from "../actions";

export const metadata = { title: "Billing" };

export default async function Billing({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const sp = await searchParams;
  if (!(await canManageBilling(ctx))) {
    const ownerId = await billingOwnerId(ctx.tenant.id);
    const owner = ownerId ? await db.user.findUnique({ where: { id: ownerId }, select: { name: true } }) : null;
    return (
      <div className="card max-w-xl p-6 text-sm">
        <h2 className="font-medium">Billing</h2>
        <p className="mt-2 text-ink/70 dark:text-gray-300">Billing for {ctx.tenant.name} is managed by {owner?.name ?? "the account owner"}. Nothing is charged to you.</p>
      </div>
    );
  }

  const [profile, sub, events] = await Promise.all([
    db.billingProfile.findUnique({ where: { tenantId: ctx.tenant.id } }),
    currentSubscription(ctx.tenant.id),
    db.subscriptionEvent.findMany({ where: { tenantId: ctx.tenant.id }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const card = profile ? describeCard(profile) : null;
  const stripe = stripeMode();
  const v = (k: keyof NonNullable<typeof profile>, fallback = "") => (profile?.[k] as string | null | undefined) ?? fallback;

  return (
    <div className="space-y-8">
      <Flash sp={sp} />

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="font-medium">Payment method</h2>
          {card ? (
            <div className="mt-4 flex items-center gap-3">
              <CardIcon />
              <div>
                <p className="font-medium">{card}</p>
                {profile?.paymentMethodUpdatedAt && <p className="text-xs text-ink/60 dark:text-gray-400">Added {fmtDate(profile.paymentMethodUpdatedAt)}</p>}
              </div>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-3 text-sm text-ink/70 dark:text-gray-300"><CardIcon /> No payment method on file.</div>
          )}
          <button type="button" className="btn-ghost mt-5" disabled title="Available once online payments are switched on">
            {card ? "Update card" : "Add a card"}
          </button>
          <p className="mt-3 text-xs text-ink/60 dark:text-gray-400">
            {stripe === "off"
              ? "Online card payments are coming soon. Until then your plan is billed by invoice."
              : "Cards are entered on Stripe's secure form."}{" "}
            Bell Piano Academy never stores your full card number. Payments are processed by Stripe, and we keep only the card brand, last 4 digits and expiry so you can recognise it.
          </p>
        </section>

        <section className="card p-6">
          <h2 className="font-medium">Current plan</h2>
          {sub ? (
            <>
              <p className="mt-3 font-serif text-2xl font-semibold">{sub.tier.name}</p>
              <p className="text-sm text-ink/60 dark:text-gray-400">
                {isCompActive(sub) ? "Complimentary" : `${formatCents(sub.priceCents ?? tierPriceCents(sub.tier, sub.annual))} per ${sub.annual ? "year" : "month"}`} · {describeState(sub).label}
              </p>
              {sub.currentPeriodEnd && <p className="mt-1 text-sm text-ink/60 dark:text-gray-400">{sub.cancelAtPeriodEnd ? "Ends" : "Renews"} {fmtDate(sub.currentPeriodEnd)}</p>}
              <Link href="/account/plan" className="mt-4 inline-block text-sm text-gold hover:underline">Upgrade or downgrade →</Link>
            </>
          ) : (
            <p className="mt-3 text-sm text-ink/60 dark:text-gray-400">No subscription on this account.</p>
          )}
        </section>
      </div>

      <section className="card p-6">
        <h2 className="font-medium">Billing contact &amp; address</h2>
        <p className="mt-1 text-sm text-ink/60 dark:text-gray-400">Shown on receipts and invoices for {ctx.tenant.name}.</p>
        <form action={updateBillingProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">Name on invoices<input name="billingName" defaultValue={v("billingName", ctx.user.name)} maxLength={120} autoComplete="name" className="input mt-1" /></label>
          <label className="block text-sm">Billing email<input name="billingEmail" type="email" defaultValue={v("billingEmail", ctx.user.email)} maxLength={200} autoComplete="email" className="input mt-1" /></label>
          <label className="block text-sm">Phone <span className="text-ink/50">(optional)</span><input name="phone" type="tel" defaultValue={v("phone")} maxLength={40} autoComplete="tel" className="input mt-1" /></label>
          <label className="block text-sm">Tax ID <span className="text-ink/50">(optional, schools and businesses)</span><input name="taxId" defaultValue={v("taxId")} maxLength={40} className="input mt-1" /></label>
          <label className="block text-sm sm:col-span-2">Address<input name="addressLine1" defaultValue={v("addressLine1")} maxLength={160} autoComplete="address-line1" className="input mt-1" /></label>
          <label className="block text-sm sm:col-span-2">Address line 2 <span className="text-ink/50">(optional)</span><input name="addressLine2" defaultValue={v("addressLine2")} maxLength={160} autoComplete="address-line2" className="input mt-1" /></label>
          <label className="block text-sm">City<input name="city" defaultValue={v("city")} maxLength={80} autoComplete="address-level2" className="input mt-1" /></label>
          <label className="block text-sm">State / province<input name="region" defaultValue={v("region")} maxLength={80} autoComplete="address-level1" className="input mt-1" /></label>
          <label className="block text-sm">ZIP / postal code<input name="postalCode" defaultValue={v("postalCode")} maxLength={20} autoComplete="postal-code" className="input mt-1" /></label>
          <label className="block text-sm">Country
            <select name="country" defaultValue={v("country", "US")} autoComplete="country" className="input mt-1">
              {COUNTRIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
          </label>
          <div className="sm:col-span-2"><button className="btn-primary">Save billing details</button></div>
        </form>
      </section>

      <section className="card p-6">
        <h2 className="font-medium">Billing history</h2>
        {events.length ? (
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-ink/60 dark:text-gray-400"><tr><th className="py-2 font-normal">Date</th><th className="py-2 font-normal">Activity</th><th className="py-2 text-right font-normal">Amount</th></tr></thead>
            <tbody className="divide-y divide-ink/10 dark:divide-white/10">
              {events.map((e) => (
                <tr key={e.id}><td className="whitespace-nowrap py-2 pr-4">{fmtDate(e.createdAt)}</td><td className="py-2">{e.summary}</td><td className="py-2 text-right">{e.amountCents == null ? "" : formatCents(e.amountCents, { signed: true })}</td></tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-3 text-sm text-ink/60 dark:text-gray-400">No billing activity yet. Receipts will appear here once online payments are switched on.</p>
        )}
      </section>
    </div>
  );
}

function CardIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8 text-ink/50 dark:text-gray-400" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M2.5 10h19M6 15h4" /></svg>
  );
}
