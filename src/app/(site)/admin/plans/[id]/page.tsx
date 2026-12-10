import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Flash } from "@/components/Flash";
import { deleteTier, updateTier } from "../../actions";
import { TierFields } from "../TierFields";

export default async function EditTier({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const tier = await db.planTier.findUnique({ where: { id } });
  if (!tier) notFound();
  const [active, total] = await Promise.all([
    db.subscription.count({ where: { tierId: id, status: { not: "CANCELED" } } }),
    db.subscription.count({ where: { tierId: id } }),
  ]);
  return (
    <div className="max-w-3xl space-y-6">
      <p className="text-sm"><Link href="/admin/plans" className="hover:underline">← Subscription levels</Link></p>
      <h1 className="font-serif text-4xl font-semibold">{tier.name}</h1>
      <Flash sp={sp} />
      <p className="text-sm text-ink/60 dark:text-gray-400">{active} active account{active === 1 ? "" : "s"} on this level.{tier.stripeProductId && ` Stripe product ${tier.stripeProductId}.`}</p>
      <form action={updateTier} className="card space-y-4 p-6">
        <input type="hidden" name="id" value={tier.id} />
        <TierFields tier={tier} />
        <button className="btn-primary">Save level</button>
      </form>
      {total === 0 && (
        <form action={deleteTier} className="card flex items-center justify-between gap-4 p-5 text-sm">
          <input type="hidden" name="id" value={tier.id} />
          <span>No account has ever used this level, so it can be deleted.</span>
          <button className="btn-ghost text-red-700 dark:text-red-300">Delete level</button>
        </form>
      )}
    </div>
  );
}
