import Link from "next/link";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { studentScope } from "@/lib/teaching";
import { completionPct } from "@/lib/curriculum";
import { formatDuration } from "@/components/lesson/recording";

export const metadata = { title: "Teaching" };

export default async function TeachHome() {
  const ctx = await requireContext();
  const scope = await studentScope(ctx);
  const weekAgo = new Date(Date.now() - 7 * 864e5);
  const [students, toReview, approvals, lessonCount, dueSoon] = await Promise.all([
    db.studentProfile.findMany({ where: scope, include: { progress: true, sessions: { where: { startedAt: { gte: weekAgo } } } }, orderBy: { displayName: "asc" } }),
    db.practiceRecording.count({ where: { tenantId: ctx.tenant.id, status: "SUBMITTED", deletedAt: null, student: scope } }),
    db.studentProgress.count({ where: { tenantId: ctx.tenant.id, status: "TEACHER_REVIEW_REQUIRED", student: scope } }),
    db.lesson.count({ where: { edition: { playbook: { slug: "foundations" }, isCurrent: true } } }),
    db.lessonAssignment.findMany({ where: { tenantId: ctx.tenant.id, dueAt: { gte: new Date(), lte: new Date(Date.now() + 7 * 864e5) } }, include: { student: true, classGroup: true, lesson: true, playbook: true }, orderBy: { dueAt: "asc" }, take: 8 }),
  ]);
  const totalWeek = students.reduce((a, s) => a + s.sessions.reduce((b, x) => b + x.durationSec, 0), 0);
  const inactive = students.filter((s) => s.sessions.length === 0);
  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/teach/students" className="card p-5"><p className="text-xs uppercase tracking-wider text-ink/60">Students</p><p className="mt-1 font-serif text-3xl font-semibold">{students.length}</p></Link>
        <Link href="/teach/review" className="card p-5"><p className="text-xs uppercase tracking-wider text-ink/60">Recordings to review</p><p className="mt-1 font-serif text-3xl font-semibold">{toReview}</p><p className="text-xs text-ink/50">{approvals} completion{approvals === 1 ? "" : "s"} awaiting approval</p></Link>
        <div className="card p-5"><p className="text-xs uppercase tracking-wider text-ink/60">Studio practice this week</p><p className="mt-1 font-serif text-3xl font-semibold">{formatDuration(totalWeek)}</p></div>
        <div className="card p-5"><p className="text-xs uppercase tracking-wider text-ink/60">No practice in 7 days</p><p className="mt-1 font-serif text-3xl font-semibold">{inactive.length}</p></div>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card overflow-x-auto lg:col-span-2">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-ink/60 dark:text-gray-400"><tr><th className="p-4">Student</th><th className="p-4">Progress</th><th className="p-4">Practice (7 days)</th></tr></thead>
            <tbody className="divide-y divide-ink/10 dark:divide-white/10">
              {students.map((s) => {
                const pct = completionPct(s.progress.map((p) => p.status), lessonCount);
                const week = s.sessions.reduce((a, x) => a + x.durationSec, 0);
                return (
                  <tr key={s.id}>
                    <td className="p-4"><Link className="font-medium underline-offset-4 hover:underline" href={`/teach/students/${s.id}`}>{s.displayName}</Link></td>
                    <td className="p-4"><div className="flex items-center gap-2"><div className="h-2 w-28 rounded-full bg-ink/10 dark:bg-white/10"><div className="h-2 rounded-full bg-gold" style={{ width: `${pct}%` }} /></div>{pct}%</div></td>
                    <td className="p-4 tabular-nums">{formatDuration(week)} <span className="text-xs text-ink/50">/ goal {s.practiceGoalMin * 7} min</span></td>
                  </tr>
                );
              })}
              {students.length === 0 && <tr><td colSpan={3} className="p-4 text-ink/50">No students yet. <Link href="/teach/students" className="underline">Invite your first student</Link>.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card p-5">
          <h2 className="font-medium">Due this week</h2>
          {dueSoon.length === 0 ? <p className="mt-2 text-sm text-ink/50">Nothing due in the next 7 days.</p> : (
            <ul className="mt-2 space-y-2 text-sm">
              {dueSoon.map((a) => <li key={a.id} className="rounded-lg bg-ink/5 p-3 dark:bg-white/5"><p className="font-medium">{a.lesson?.title ?? a.playbook?.title}</p><p className="text-xs text-ink/60">{a.student?.displayName ?? a.classGroup?.name} · due {a.dueAt?.toLocaleDateString()}</p></li>)}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
