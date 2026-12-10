import Link from "next/link";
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
      <nav className="mt-3 flex flex-wrap gap-1 border-b border-ink/10 pb-2 text-sm dark:border-white/10 print:hidden" aria-label="Teaching">
        {NAV.map(([href, label]) => (
          <Link key={href} href={href} className="rounded-full px-3 py-1.5 hover:bg-ink/5 dark:hover:bg-white/10">{label}</Link>
        ))}
      </nav>
      <div className="mt-6">{children}</div>
    </div>
  );
}
