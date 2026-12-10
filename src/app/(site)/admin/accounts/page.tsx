import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { describeState } from "@/lib/billing/subscriptions";

const TONE = { good: "text-emerald-700 dark:text-emerald-300", warn: "text-amber-700 dark:text-amber-300", bad: "text-red-700 dark:text-red-300" };

export default async function AccountsAdmin({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const term = q.trim();
  const where: Prisma.TenantWhereInput = term
    ? { OR: [{ name: { contains: term, mode: "insensitive" } }, { slug: { contains: term, mode: "insensitive" } }, { memberships: { some: { user: { email: { contains: term, mode: "insensitive" } } } } }] }
    : {};
  const tenants = await db.tenant.findMany({
    where,
    take: 200,
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { studentProfiles: true } }, subscriptions: { take: 1, orderBy: { createdAt: "desc" }, include: { tier: true } } },
  });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl font-semibold">Accounts</h1>
          <p className="mt-1 text-sm text-ink/60 dark:text-gray-400">Open an account to change its plan, comp it, or cancel and refund.</p>
        </div>
        <form className="flex gap-2">
          <input name="q" defaultValue={term} placeholder="Name or member email" className="input w-64" aria-label="Search accounts" />
          <button className="btn-ghost">Search</button>
        </form>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-ink/60 dark:text-gray-400">
            <tr><th className="p-4">Account</th><th className="p-4">Level</th><th className="p-4">Status</th><th className="p-4">Students</th><th className="p-4">Since</th></tr>
          </thead>
          <tbody className="divide-y divide-ink/10 dark:divide-white/10">
            {tenants.map((t) => {
              const s = t.subscriptions[0];
              const st = s ? describeState(s) : null;
              return (
                <tr key={t.id} className="hover:bg-ink/[0.03] dark:hover:bg-white/5">
                  <td className="p-4"><Link href={`/admin/accounts/${t.id}`} className="font-medium hover:underline">{t.name}</Link><span className="block text-xs text-ink/50 dark:text-gray-500">{t.kind.toLowerCase()}</span></td>
                  <td className="p-4">{s ? `${s.tier.name}${s.annual ? " (annual)" : ""}` : "—"}</td>
                  <td className={`p-4 ${st ? TONE[st.tone] : ""}`}>{st ? <>{st.label}{st.detail && <span className="block text-xs opacity-80">{st.detail}</span>}</> : "No subscription"}</td>
                  <td className="p-4">{t._count.studentProfiles}{s && <span className="text-ink/50 dark:text-gray-500"> / {s.seatLimit}</span>}</td>
                  <td className="p-4 text-ink/60 dark:text-gray-400">{t.createdAt.toLocaleDateString()}</td>
                </tr>
              );
            })}
            {tenants.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-ink/50">No accounts match.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
