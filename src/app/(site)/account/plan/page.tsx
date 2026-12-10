import Link from "next/link";
import { redirect } from "next/navigation";
import { requireContext } from "@/lib/context";
import { Flash } from "@/components/Flash";
import { formatCents } from "@/lib/billing/money";
import { listTiers, tierPriceCents } from "@/lib/billing/tiers";
import { billingErrorMessage } from "@/lib/billing/errors";
import { canManageBilling, currentSubscription, describeState, isCompActive, previewPlanChange, seatsInUse, type ChangePreview } from "@/lib/billing/subscriptions";
import { changeMyPlan } from "./actions";

export const metadata = { title: "My plan" };

export default async function MyPlan({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; tier?: string; interval?: string }> }) {
  const ctx = await requireContext();
  const sp = await searchParams;
  if (!(await canManageBilling(ctx))) redirect("/account");
  const sub = await currentSubscription(ctx.tenant.id);
  if (!sub) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-serif text-4xl font-semibold">My plan</h1>
        <p className="mt-4 text-sm">This account doesn&apos;t have a subscription. Please contact us.</p>
      </div>
    );
  }
  const [tiers, seats] = await Promise.all([listTiers({ activeOnly: true }), seatsInUse(ctx.tenant.id)]);
  const choices = tiers.filter((t) => t.selfServe && t.monthlyPriceCents > 0);
  const state = describeState(sub);
  const comped = isCompActive(sub);
  const canChange = !comped && sub.status !== "CANCELED" && sub.status !== "INCOMPLETE";

  const chosen = sp.tier ? choices.find((t) => t.id === sp.tier) : undefined;
  const annual = sp.interval === "year";
  let preview: ChangePreview | null = null;
  let previewError: string | null = null;
  if (chosen && canChange) {
    try {
      preview = await previewPlanChange(sub, chosen, annual);
    } catch (e) {
      previewError = billingErrorMessage(e);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12">
      <div>
        <p className="label"><Link href="/account" className="hover:underline">My account</Link></p>
        <h1 className="mt-2 font-serif text-4xl font-semibold">My plan</h1>
      </div>
      <Flash sp={sp} />
      <div className="card flex flex-wrap items-center gap-6 p-6">
        <div className="flex-1">
          <p className="text-xs uppercase tracking-wider text-ink/60 dark:text-gray-400">Current plan</p>
          <p className="mt-1 font-serif text-3xl font-semibold">{sub.tier.name}</p>
          <p className="text-sm text-ink/60 dark:text-gray-400">{comped ? "Complimentary" : `${formatCents(sub.priceCents ?? tierPriceCents(sub.tier, sub.annual))} per ${sub.annual ? "year" : "month"}`} · {seats.students} of {sub.seatLimit} student seat{sub.seatLimit === 1 ? "" : "s"} used</p>
        </div>
        <div className="text-right">
          <p className="font-medium">{state.label}</p>
          {state.detail && <p className="text-sm text-ink/60 dark:text-gray-400">{state.detail}</p>}
        </div>
      </div>

      {!canChange ? (
        <p className="text-sm text-ink/70 dark:text-gray-300">{comped ? "Your account is complimentary, so plan changes are handled by us. Please get in touch." : "Your subscription isn't active, so it can't be changed here. Please get in touch."}</p>
      ) : chosen && (preview || previewError) ? (
        <section className="card space-y-4 p-6">
          <h2 className="font-serif text-2xl font-semibold">Review your change</h2>
          <p className="text-sm">{sub.tier.name}{sub.annual ? " (annual)" : ""} → <strong>{chosen.name}{annual ? " (annual)" : " (monthly)"}</strong> at {formatCents(tierPriceCents(chosen, annual))} per {annual ? "year" : "month"}</p>
          {previewError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{previewError}</p>}
          {preview?.blocked && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{preview.blocked}</p>}
          {preview && !preview.blocked && (
            <>
              {preview.basis !== "no_charge" && (
                <dl className="grid max-w-sm grid-cols-2 gap-y-1 text-sm">
                  <dt className="text-ink/60 dark:text-gray-400">Credit for unused time</dt><dd className="text-right">{formatCents(-preview.creditCents)}</dd>
                  <dt className="text-ink/60 dark:text-gray-400">New plan, rest of period</dt><dd className="text-right">{formatCents(preview.chargeCents)}</dd>
                  <dt className="font-medium">{preview.dueNowCents >= 0 ? "Due now" : "Credit to your account"}</dt><dd className="text-right font-medium">{formatCents(Math.abs(preview.dueNowCents))}</dd>
                </dl>
              )}
              <p className="text-sm text-ink/70 dark:text-gray-300">{preview.note}{preview.basis === "estimate" && " (estimate)"}</p>
              <form action={changeMyPlan} className="flex flex-wrap gap-3">
                <input type="hidden" name="tierId" value={chosen.id} />
                <input type="hidden" name="fromTierId" value={sub.tierId} />
                <input type="hidden" name="interval" value={annual ? "year" : "month"} />
                <button className="btn-primary">Confirm {preview.direction === "upgrade" ? "upgrade" : preview.direction === "downgrade" ? "downgrade" : "change"}</button>
                <Link href="/account/plan" className="btn-ghost">Back</Link>
              </form>
            </>
          )}
          {(previewError || preview?.blocked) && <Link href="/account/plan" className="btn-ghost">Back</Link>}
        </section>
      ) : (
        <form method="get" className="space-y-4">
          <fieldset className="flex gap-4 text-sm">
            <legend className="sr-only">Billing interval</legend>
            <label className="flex items-center gap-2"><input type="radio" name="interval" value="month" defaultChecked={!sub.annual} /> Pay monthly</label>
            <label className="flex items-center gap-2"><input type="radio" name="interval" value="year" defaultChecked={sub.annual} /> Pay yearly</label>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {choices.map((t) => {
              const current = t.id === sub.tierId;
              const tooSmall = seats.students > t.seats;
              return (
                <label key={t.id} className={`card relative flex cursor-pointer flex-col gap-2 p-5 has-[:checked]:ring-2 has-[:checked]:ring-gold ${tooSmall ? "opacity-60" : ""}`}>
                  <input type="radio" name="tier" value={t.id} defaultChecked={current} disabled={tooSmall} className="absolute right-4 top-4" />
                  <span className="font-medium">{t.name}{current && <span className="ml-2 rounded-full bg-ink/5 px-2 py-0.5 text-xs dark:bg-white/10">current</span>}</span>
                  <span className="font-serif text-3xl font-semibold">{formatCents(t.monthlyPriceCents)}<span className="font-sans text-sm font-normal text-ink/60 dark:text-gray-400"> /mo</span></span>
                  {t.annualPriceCents && <span className="text-xs text-ink/60 dark:text-gray-400">or {formatCents(t.annualPriceCents)} /yr</span>}
                  <ul className="space-y-1 text-sm text-ink/70 dark:text-gray-300">{t.features.map((f) => <li key={f}>✓ {f}</li>)}</ul>
                  {tooSmall && <span className="text-xs text-amber-700 dark:text-amber-300">You have {seats.students} students; this plan allows {t.seats}.</span>}
                </label>
              );
            })}
          </div>
          <button className="btn-primary">Review change</button>
          <p className="text-xs text-ink/50 dark:text-gray-500">Upgrades and downgrades are prorated: you&apos;re credited for unused time on your current plan and charged for the rest of the period on the new one. Prices are placeholders until launch.</p>
        </form>
      )}
    </div>
  );
}
