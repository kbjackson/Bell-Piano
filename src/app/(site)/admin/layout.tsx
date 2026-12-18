import { NavLink } from "@/components/NavLink";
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
      <div className="dark brand-band flex flex-wrap items-center gap-3 overflow-hidden rounded-3xl px-6 py-6 shadow-[0_30px_60px_-30px_rgb(16_20_31/0.6)] sm:px-8">
        <p className="label">Administration</p>
        <nav className="flex gap-1 text-sm">
          <NavLink href="/admin/accounts" className="rounded-full px-3.5 py-1.5 font-medium text-gray-300 transition hover:bg-white/10 hover:text-white" activeClassName="bg-white/15 !text-white">Accounts</NavLink>
          <NavLink href="/admin/plans" className="rounded-full px-3.5 py-1.5 font-medium text-gray-300 transition hover:bg-white/10 hover:text-white" activeClassName="bg-white/15 !text-white">Subscription levels</NavLink>
        </nav>
        <span className={`ml-auto rounded-full px-3 py-1 text-xs font-medium ${mode === "live" ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100" : mode === "test" ? "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100" : "bg-ink/5 text-ink/70 dark:bg-white/10 dark:text-gray-300"}`}>
          {mode === "live" ? "Stripe: live" : mode === "test" ? "Stripe: test mode" : "Stripe not connected: changes are recorded here only"}
        </span>
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
