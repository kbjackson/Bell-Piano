import Link from "next/link";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { studentScope } from "@/lib/teaching";
import { completionPct, DONE_STATUSES } from "@/lib/curriculum";
import { formatDuration } from "@/components/lesson/recording";

export const metadata = { title: "Reports" };

export default async function Reports() {
  const ctx = await requireContext();
  const since = new Date(Date.now() - 30 * 864e5);
  const students = await db.studentProfile.findMany({ where: await studentScope(ctx), include: { progress: true, sessions: { where: { startedAt: { gte: since } } }, recordings: { where: { deletedAt: null, createdAt: { gte: since } } } }, orderBy: { displayName: "asc" } });
  const lessonCount = await db.lesson.count({ where: { edition: { playbook: { slug: "foundations" }, isCurrent: true } } });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl font-semibold">Last 30 days</h2>
        <a href="/api/teach/reports.csv" className="btn-primary">Download CSV</a>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-ink/60"><tr><th className="p-3">Student</th><th className="p-3">Practice</th><th className="p-3">Days</th><th className="p-3">Recordings</th><th className="p-3">Completed</th><th className="p-3">Foundations</th><th className="p-3"></th></tr></thead>
          <tbody className="divide-y divide-ink/10 dark:divide-white/10">
            {students.map((s) => (
              <tr key={s.id}>
                <td className="p-3 font-medium">{s.displayName}</td>
                <td className="p-3 tabular-nums">{formatDuration(s.sessions.reduce((a, x) => a + x.durationSec, 0))}</td>
                <td className="p-3">{new Set(s.sessions.map((x) => x.startedAt.toISOString().slice(0, 10))).size}</td>
                <td className="p-3">{s.recordings.length}</td>
                <td className="p-3">{s.progress.filter((p) => DONE_STATUSES.includes(p.status)).length}</td>
                <td className="p-3">{completionPct(s.progress.map((p) => p.status), lessonCount)}%</td>
                <td className="p-3 text-right"><Link href={`/teach/students/${s.id}/report`} className="text-xs underline">Report</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
