import Link from "next/link";
import { redirect } from "next/navigation";
import { requireContext } from "@/lib/context";
import { stripeMode } from "@/lib/billing/stripe";

export const metadata = { title: "Administration" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext();
  if (!ctx.user.isSuperAdmin) redirect("/dashboard");
  const mode = stripeMode();
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center gap-3">
        <p className="label">Administration</p>
        <nav className="flex gap-1 text-sm">
          <Link href="/admin/accounts" className="rounded-full px-3 py-1.5 hover:bg-ink/5 dark:hover:bg-white/10">Accounts</Link>
          <Link href="/admin/plans" className="rounded-full px-3 py-1.5 hover:bg-ink/5 dark:hover:bg-white/10">Subscription levels</Link>
        </nav>
        <span className={`ml-auto rounded-full px-3 py-1 text-xs font-medium ${mode === "live" ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100" : mode === "test" ? "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100" : "bg-ink/5 text-ink/70 dark:bg-white/10 dark:text-gray-300"}`}>
          {mode === "live" ? "Stripe: live" : mode === "test" ? "Stripe: test mode" : "Stripe not connected: changes are recorded here only"}
        </span>
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
