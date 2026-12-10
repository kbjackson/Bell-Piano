import { notFound } from "next/navigation";
import { requireContext } from "@/lib/context";
import { assertManagesStudent } from "@/lib/teaching";
import { studentReport } from "@/lib/reports";
import { ReportView } from "@/components/ReportView";

export const metadata = { title: "Progress report" };

export default async function Report({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireContext();
  try { await assertManagesStudent(ctx, id); } catch { notFound(); }
  const r = await studentReport(ctx.tenant.id, id);
  return <ReportView r={r} studio={ctx.tenant.brandName ?? ctx.tenant.name} preparedBy={ctx.user.name} />;
}

