import Link from "next/link";
import { db } from "@/lib/db";
import { Flash } from "@/components/Flash";
import { formatCents } from "@/lib/billing/money";
import { createTier } from "../actions";
import { TierFields } from "./TierFields";

export default async function PlansAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const tiers = await db.planTier.findMany({ orderBy: [{ rank: "asc" }, { monthlyPriceCents: "asc" }], include: { _count: { select: { subscriptions: { where: { status: { not: "CANCELED" } } } } } } });
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-4xl font-semibold">Subscription levels</h1>
        <p className="mt-1 text-sm text-ink/60 dark:text-gray-400">Names, prices, seats and features. Price changes apply to new subscribers and plan changes; current subscribers keep their price.</p>
      </div>
      <Flash sp={sp} />
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-ink/60 dark:text-gray-400">
            <tr><th className="p-4">Level</th><th className="p-4">Monthly</th><th className="p-4">Annual</th><th className="p-4">Seats</th><th className="p-4">Accounts</th><th className="p-4">Status</th><th className="p-4" /></tr>
          </thead>
          <tbody className="divide-y divide-ink/10 dark:divide-white/10">
            {tiers.map((t) => (
              <tr key={t.id}>
                <td className="p-4"><span className="font-medium">{t.name}</span><span className="block text-xs text-ink/50 dark:text-gray-500">{t.code} · rank {t.rank}</span></td>
                <td className="p-4">{t.monthlyPriceCents ? formatCents(t.monthlyPriceCents) : "Contact us"}</td>
                <td className="p-4">{formatCents(t.annualPriceCents)}</td>
                <td className="p-4">{t.seats}</td>
                <td className="p-4">{t._count.subscriptions}</td>
                <td className="p-4 text-xs">
                  {t.isActive ? "Offered" : "Retired"}
                  {t.isActive && !t.selfServe && " · admin only"}
                  {t.stripeProductId && " · Stripe ✓"}
                </td>
                <td className="p-4 text-right"><Link href={`/admin/plans/${t.id}`} className="btn-ghost">Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="card max-w-3xl p-6">
        <h2 className="font-serif text-2xl font-semibold">New level</h2>
        <form action={createTier} className="mt-4 space-y-4">
          <TierFields />
          <button className="btn-primary">Create level</button>
        </form>
      </section>
    </div>
  );
}
