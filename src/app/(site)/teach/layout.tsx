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
      <div className="dark brand-band overflow-hidden rounded-3xl px-6 pt-8 shadow-[0_30px_60px_-30px_rgb(16_20_31/0.6)] sm:px-10 print:bg-none print:p-0 print:text-ink">
      <p className="label">{ctx.tenant.brandName ?? ctx.tenant.name}</p>
      <p className="mt-2 font-serif text-4xl font-semibold text-white print:hidden">Teaching</p>
      <nav className="mt-6 flex flex-wrap gap-1 text-sm print:hidden" aria-label="Teaching">
        {NAV.map(([href, label]) => (
          <NavLink key={href} href={href} exact={href === "/teach"} className="border-b-2 border-transparent px-3 pb-3.5 pt-1.5 font-medium text-ink/60 transition hover:text-ink dark:text-gray-400 dark:hover:text-white" activeClassName="!border-gold !text-ink dark:!text-white">{label}</NavLink>
        ))}
      </nav>
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
