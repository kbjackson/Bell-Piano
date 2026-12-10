import { db } from "@/lib/db";
import { apiContext, apiError } from "@/lib/context";
import { studentScope } from "@/lib/teaching";
import { DONE_STATUSES } from "@/lib/curriculum";
import { toCsv } from "@/lib/reports";
import { audit } from "@/lib/audit";

export async function GET() {
  try {
    const ctx = await apiContext();
    const since = new Date(Date.now() - 30 * 864e5);
    const students = await db.studentProfile.findMany({ where: await studentScope(ctx), include: { user: { select: { email: true } }, progress: true, sessions: { where: { startedAt: { gte: since } } }, recordings: { where: { deletedAt: null, createdAt: { gte: since } } } }, orderBy: { displayName: "asc" } });
    const rows: unknown[][] = [["Student", "Email", "Practice minutes (30d)", "Days practiced (30d)", "Recordings (30d)", "Lessons completed", "Lessons started", "Total practice minutes"]];
    for (const s of students) {
      rows.push([
        s.displayName,
        s.user?.email ?? "",
        Math.round(s.sessions.reduce((a, x) => a + x.durationSec, 0) / 60),
        new Set(s.sessions.map((x) => x.startedAt.toISOString().slice(0, 10))).size,
        s.recordings.length,
        s.progress.filter((p) => DONE_STATUSES.includes(p.status)).length,
        s.progress.filter((p) => p.status !== "NOT_STARTED").length,
        Math.round(s.progress.reduce((a, p) => a + p.practiceSeconds, 0) / 60),
      ]);
    }
    await audit({ action: "report.export_csv", tenantId: ctx.tenant.id, actorUserId: ctx.user.id });
    return new Response(toCsv(rows), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="bell-piano-progress-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return apiError(e);
  }
}
