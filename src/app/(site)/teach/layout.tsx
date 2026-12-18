import { NavLink } from "@/components/NavLink";
import { redirect } from "next/navigation";
import { requireContext } from "@/lib/context";
import { isTeacherLike } from "@/lib/teaching";

const NAV = [
  ["/teach", "Overview"],
  ["/teach/students", "Students"],
  ["/teach/classes", "Classes"],
  ["/teach/assignments", "Assignments"],
  ["/teach/review", "Review"],
  ["/teach/reports", "Reports"],
];

export default async function TeachLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext();
  if (!isTeacherLike(ctx)) redirect("/dashboard");
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <p className="label">{ctx.tenant.brandName ?? ctx.tenant.name} · Teaching</p>
      <nav className="mt-3 flex flex-wrap gap-1 border-b border-ink/[0.08] text-sm dark:border-white/10 print:hidden" aria-label="Teaching">
        {NAV.map(([href, label]) => (
          <NavLink key={href} href={href} exact={href === "/teach"} className="-mb-px border-b-2 border-transparent px-3 pb-2.5 pt-1.5 font-medium text-ink/60 transition hover:text-ink dark:text-gray-400 dark:hover:text-white" activeClassName="!border-gold !text-ink dark:!text-white">{label}</NavLink>
        ))}
      </nav>
      <div className="mt-6">{children}</div>
    </div>
  );
}
