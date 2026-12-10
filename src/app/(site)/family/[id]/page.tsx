import { notFound } from "next/navigation";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { studentReport } from "@/lib/reports";
import { ReportView } from "@/components/ReportView";

export const metadata = { title: "Progress report" };

/** Guardian view of a linked child's progress report. */
export default async function FamilyReport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireContext();
  const link = await db.guardianRelationship.findUnique({ where: { guardianUserId_studentProfileId: { guardianUserId: ctx.user.id, studentProfileId: id } } });
  if (!link || link.tenantId !== ctx.tenant.id) notFound();
  const r = await studentReport(ctx.tenant.id, id);
  return <div className="px-4 py-10"><ReportView r={r} studio={ctx.tenant.brandName ?? ctx.tenant.name} /></div>;
}
