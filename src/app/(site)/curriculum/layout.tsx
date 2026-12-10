import Link from "next/link";
import { redirect } from "next/navigation";
import { requireContext } from "@/lib/context";
import { can } from "@/lib/roles";

export const metadata = { title: "Curriculum" };

export default async function CurriculumLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext();
  if (!can(ctx.roles, "curriculum.manage", ctx.user.isSuperAdmin)) redirect("/dashboard");
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <p className="label">
        <Link href="/curriculum" className="hover:underline">Curriculum editor</Link>
      </p>
      <div className="mt-4">{children}</div>
    </div>
  );
}
