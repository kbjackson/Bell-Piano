import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Flash } from "@/components/Flash";
import { ROLE_LABEL } from "@/lib/roles";
import { formatCents } from "@/lib/billing/money";
import { getStripe } from "@/lib/billing/stripe";
import { listTiers, tierPriceCents } from "@/lib/billing/tiers";
import { billingErrorMessage } from "@/lib/billing/errors";
import { currentSubscription, describeState, isCompActive, isStripeLinked, refundableCents, seatsInUse } from "@/lib/billing/subscriptions";
import { adminCancel, adminChangePlan, adminComp, adminEndComp, adminLinkStripe, startSubscription } from "../../actions";

const TONE = { good: "bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100", warn: "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100", bad: "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-100" };

export default async function AccountAdmin({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const tenant = await db.tenant.findUnique({ where: { id }, include: { memberships: { include: { user: { select: { name: true, email: true } } }, orderBy: { createdAt: "asc" } } } });
  if (!tenant) notFound();
  const [sub, tiers, seats] = await Promise.all([currentSubscription(id), listTiers(), seatsInUse(id)]);
  const events = sub ? await db.subscriptionEvent.findMany({ where: { tenantId: id }, include: { actor: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 50 }) : [];
  let refundable: { cents: number; source: string } | null = null;
  let refundError: string | null = null;
  if (sub && sub.status !== "CANCELED") {
    try {
      refundable = await refundableCents(sub);
    } catch (e) {
      refundError = billingErrorMessage(e);
    }
  }
  const state = sub ? describeState(sub) : null;
  const comped = sub ? isCompActive(sub) : false;
  const linked = sub ? isStripeLinked(sub) : false;
  const people = new Map<string, { name: string; email: string; roles: string[] }>();
  for (const m of tenant.memberships) {
    const p = people.get(m.userId) ?? { name: m.user.name, email: m.user.email, roles: [] };
    p.roles.push(ROLE_LABEL[m.role]);
    people.set(m.userId, p);
  }
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <p className="text-sm"><Link href="/admin/accounts" className="hover:underline">← Accounts</Link></p>
      <div>
        <h1 className="font-serif text-4xl font-semibold">{tenant.name}</h1>
        <p className="text-sm text-ink/60 dark:text-gray-400">{tenant.kind.toLowerCase()} account · {seats.students} student{seats.students === 1 ? "" : "s"}{seats.pending ? `, ${seats.pending} invited` : ""} · created {tenant.createdAt.toLocaleDateString()}</p>
      </div>
      <Flash sp={sp} />

      {!sub || sub.status === "CANCELED" ? (
        <form action={startSubscription} className="card flex flex-wrap items-end gap-3 p-5">
          <input type="hidden" name="tenantId" value={id} />
          <p className="w-full text-sm">{sub ? "The subscription is cancelled. Start a new trial, or comp the account below." : "This account has no subscription."}</p>
          <label className="text-sm"><span className="label">Level</span><select name="tierId" className="input mt-1">{tiers.filter((t) => t.isActive).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <button className="btn-primary">Start trial</button>
        </form>
      ) : null}

      {sub && state && (
        <>
          <section className="grid gap-4 md:grid-cols-3">
            <div className="card p-5">
              <p className="text-xs uppercase tracking-wider text-ink/60 dark:text-gray-400">Level</p>
              <p className="mt-1 font-serif text-2xl font-semibold">{sub.tier.name}</p>
              <p className="text-sm text-ink/60 dark:text-gray-400">{formatCents(sub.priceCents)} / {sub.annual ? "year" : "month"} · {sub.seatLimit} seats</p>
              {sub.priceCents !== null && sub.priceCents !== tierPriceCents(sub.tier, sub.annual) && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">Grandfathered: the level now costs {formatCents(tierPriceCents(sub.tier, sub.annual))}.</p>}
            </div>
            <div className={`rounded-2xl p-5 ${TONE[state.tone]}`}>
              <p className="text-xs uppercase tracking-wider opacity-70">Status</p>
              <p className="mt-1 font-serif text-2xl font-semibold">{state.label}</p>
              {state.detail && <p className="text-sm opacity-80">{state.detail}</p>}
              {comped && sub.compNote && <p className="mt-1 text-xs opacity-80">Note: {sub.compNote}</p>}
            </div>
            <div className="card p-5 text-sm">
              <p className="text-xs uppercase tracking-wider text-ink/60 dark:text-gray-400">Billing</p>
              {linked ? (
                <p className="mt-1">Stripe <span className="font-mono text-xs">{sub.externalSubscriptionId}</span>{sub.externalCustomerId && <span className="block font-mono text-xs text-ink/50">{sub.externalCustomerId}</span>}</p>
              ) : (
                <>
                  <p className="mt-1 text-ink/70 dark:text-gray-300">Not linked to Stripe. Changes are recorded here; any money owed or refunded is handled by hand.</p>
                  {getStripe() && (
                    <form action={adminLinkStripe} className="mt-3 flex gap-2">
                      <input type="hidden" name="tenantId" value={id} />
                      <input name="stripeSubscriptionId" placeholder="sub_…" className="input" aria-label="Stripe subscription id" />
                      <button className="btn-ghost">Link</button>
                    </form>
                  )}
                </>
              )}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            {sub.status !== "CANCELED" && (
              <section className="card p-6">
                <h2 className="font-serif text-2xl font-semibold">Change level</h2>
                <form action={adminChangePlan} className="mt-4 space-y-3 text-sm">
                  <input type="hidden" name="tenantId" value={id} />
                  <label className="block"><span className="label">New level</span>
                    <select name="tierId" defaultValue={sub.tierId} className="input mt-1">
                      {tiers.map((t) => <option key={t.id} value={t.id}>{t.name} · {t.monthlyPriceCents ? `${formatCents(t.monthlyPriceCents)}/mo` : "custom"}{t.annualPriceCents ? ` · ${formatCents(t.annualPriceCents)}/yr` : ""} · {t.seats} seats{t.isActive ? "" : " (retired)"}</option>)}
                    </select>
                  </label>
                  <fieldset className="flex gap-4"><label className="flex items-center gap-2"><input type="radio" name="interval" value="month" defaultChecked={!sub.annual} /> Monthly</label><label className="flex items-center gap-2"><input type="radio" name="interval" value="year" defaultChecked={sub.annual} /> Annual</label></fieldset>
                  <label className="flex items-center gap-2"><input type="checkbox" name="prorate" defaultChecked /> Prorate (charge or credit the difference for the rest of this period)</label>
                  <button className="btn-primary">Change level</button>
                </form>
              </section>
            )}

            <section className="card p-6">
              <h2 className="font-serif text-2xl font-semibold">Comp this account</h2>
              {comped ? (
                <form action={adminEndComp} className="mt-4 space-y-3 text-sm">
                  <input type="hidden" name="tenantId" value={id} />
                  <p>Complimentary access is on {state.detail}.{linked && " Stripe billing is paused until it ends."}</p>
                  <button className="btn-ghost">End comp now</button>
                </form>
              ) : (
                <form action={adminComp} className="mt-4 space-y-3 text-sm">
                  <input type="hidden" name="tenantId" value={id} />
                  <p className="text-ink/60 dark:text-gray-400">Free access to {sub.tier.name}. {linked ? "Stripe stops charging until the end date." : ""} Leave the date blank for no end.</p>
                  <label className="block"><span className="label block">Comp until (optional)</span><input type="date" name="endsAt" min={today} className="input mt-1 max-w-xs" /></label>
                  <label className="block"><span className="label block">Reason</span><input name="note" maxLength={300} className="input mt-1" placeholder="e.g. Partner studio, support credit" /></label>
                  <button className="btn-primary">Comp account</button>
                </form>
              )}
            </section>

            {sub.status !== "CANCELED" && (
              <section className="card border-red-200 p-6 dark:border-red-900 lg:col-span-2">
                <h2 className="font-serif text-2xl font-semibold">Cancel and refund</h2>
                <form action={adminCancel} className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                  <input type="hidden" name="tenantId" value={id} />
                  <fieldset className="space-y-2">
                    <legend className="label">When</legend>
                    <label className="flex items-center gap-2"><input type="radio" name="when" value="now" defaultChecked /> Immediately (access ends now)</label>
                    <label className="flex items-center gap-2"><input type="radio" name="when" value="period_end" /> At the end of the billing period{sub.currentPeriodEnd ? ` (${sub.currentPeriodEnd.toLocaleDateString()})` : ""}</label>
                  </fieldset>
                  <fieldset className="space-y-2">
                    <legend className="label">Refund</legend>
                    {refundError ? <p className="text-red-700 dark:text-red-300">Couldn&apos;t load the last payment: {refundError}</p> : (
                      <p className="text-ink/60 dark:text-gray-400">Last payment: {refundable && refundable.cents > 0 ? formatCents(refundable.cents) : "none"}{refundable?.source === "local" && refundable.cents > 0 ? " (recorded here; refund it by hand)" : ""}</p>
                    )}
                    <label className="flex items-center gap-2"><input type="radio" name="refund" value="none" defaultChecked /> No refund</label>
                    <label className="flex items-center gap-2"><input type="radio" name="refund" value="full" disabled={!refundable?.cents} /> Full refund{refundable?.cents ? ` (${formatCents(refundable.cents)})` : ""}</label>
                    <label className="flex items-center gap-2"><input type="radio" name="refund" value="partial" disabled={!refundable?.cents} /> Partial refund of $<input name="refundAmount" inputMode="decimal" className="input w-28" placeholder="0.00" aria-label="Partial refund amount" /></label>
                  </fieldset>
                  <label className="sm:col-span-2"><span className="label">Reason</span><input name="reason" maxLength={500} className="input mt-1" /></label>
                  <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" name="confirm" required /> I understand this cancels {tenant.name}&apos;s subscription{linked ? " in Stripe" : ""}.</label>
                  <div className="sm:col-span-2"><button className="btn rounded-full bg-red-700 text-white hover:bg-red-800">Cancel subscription</button></div>
                </form>
              </section>
            )}
          </div>
        </>
      )}

      <section className="card p-6">
        <h2 className="font-serif text-2xl font-semibold">People</h2>
        <ul className="mt-3 divide-y divide-ink/10 text-sm dark:divide-white/10">
          {[...people.values()].map((p, i) => <li key={p.email} className="flex flex-wrap justify-between gap-2 py-2"><span>{p.name} <span className="text-ink/50">{p.email}</span>{i === 0 && <span className="ml-2 rounded-full bg-ink/5 px-2 py-0.5 text-xs dark:bg-white/10">plan owner</span>}</span><span className="text-ink/60 dark:text-gray-400">{p.roles.join(", ")}</span></li>)}
        </ul>
      </section>

      {events.length > 0 && (
        <section className="card p-6">
          <h2 className="font-serif text-2xl font-semibold">Billing history</h2>
          <ul className="mt-3 divide-y divide-ink/10 text-sm dark:divide-white/10">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{e.summary}{e.externalId && <span className="ml-2 font-mono text-xs text-ink/50">{e.externalId}</span>}</span>
                <span className="text-ink/60 dark:text-gray-400">{e.amountCents !== null && <span className="mr-3 font-medium">{formatCents(e.amountCents, { signed: true })}</span>}{e.actor?.name ?? "System"} · {e.createdAt.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
