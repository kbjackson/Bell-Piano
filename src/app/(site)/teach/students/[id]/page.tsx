import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { assertManagesStudent } from "@/lib/teaching";
import { studentReport } from "@/lib/reports";
import { STATUS_LABEL } from "@/lib/curriculum";
import { formatDuration } from "@/components/lesson/recording";
import { PracticeChart } from "@/components/PracticeChart";
import { Flash } from "@/components/Flash";
import { AssignmentForm } from "@/components/teach/AssignmentForm";
import { approveProgress, updateStudent, inviteAction, deleteAssignment, assignTeacher } from "../../actions";

export default async function StudentDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string; link?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await requireContext();
  try { await assertManagesStudent(ctx, id); } catch { notFound(); }
  const r = await studentReport(ctx.tenant.id, id);
  const s = r.student;
  const isAdmin = ctx.user.isSuperAdmin || ctx.roles.includes("SCHOOL_ADMIN");
  const teachers = isAdmin ? await db.teacherProfile.findMany({ where: { tenantId: ctx.tenant.id }, include: { user: { select: { name: true } } } }) : [];
  const here = `/teach/students/${id}`;

  return (
    <div className="space-y-8">
      <Flash sp={sp} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl font-semibold">{s.displayName}</h1>
          <p className="text-sm text-ink/60 dark:text-gray-400">{s.user?.email ?? "No login"} · Level {s.skillLevel}{s.classes.length ? ` · ${s.classes.map((c) => c.classGroup.name).join(", ")}` : ""}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/messages/${s.id}`} className="btn-ghost">Messages</Link>
          <Link href={`${here}/report`} className="btn-primary">Progress report</Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[["Practice (30 days)", formatDuration(r.totals.periodSeconds)], ["Days practiced", r.totals.daysPracticed], ["Streak", `${r.totals.streak} d`], ["Lessons completed", r.totals.completed], ["Recordings", r.totals.recordings]].map(([l, v]) => (
          <div key={String(l)} className="card p-4"><p className="text-xs uppercase tracking-wider text-ink/60">{l}</p><p className="mt-1 font-serif text-2xl font-semibold">{v}</p></div>
        ))}
      </div>

      <div className="card p-5"><h2 className="mb-3 font-medium">Practice history</h2><PracticeChart daily={r.daily} goal={s.practiceGoalMin} /></div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card overflow-x-auto lg:col-span-2">
          {r.playbooks.map((pb) => (
            <div key={pb.id}>
              <h2 className="px-4 pt-4 font-medium">{pb.title} · {pb.pct}%</h2>
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-ink/60"><tr><th className="p-3">#</th><th className="p-3">Lesson</th><th className="p-3">Status</th><th className="p-3">Practice</th><th className="p-3"></th></tr></thead>
                <tbody className="divide-y divide-ink/10 dark:divide-white/10">
                  {pb.lessons.map((l) => (
                    <tr key={l.id}>
                      <td className="p-3 tabular-nums">{l.number}</td>
                      <td className="p-3">{l.title}</td>
                      <td className="p-3">{STATUS_LABEL[l.progress?.status ?? "NOT_STARTED"]}</td>
                      <td className="p-3 tabular-nums">{l.progress ? formatDuration(l.progress.practiceSeconds) : "—"}</td>
                      <td className="p-3 text-right">
                        {l.progress && !["COMPLETED", "MASTERED"].includes(l.progress.status) && l.progress.status !== "NOT_STARTED" && (
                          <form action={approveProgress} className="inline"><input type="hidden" name="progressId" value={l.progress.id} /><button className="btn-ghost px-2.5 py-1 text-xs">Approve</button></form>
                        )}
                        {l.progress?.status === "COMPLETED" && (
                          <form action={approveProgress} className="inline"><input type="hidden" name="progressId" value={l.progress.id} /><input type="hidden" name="mastered" value="1" /><button className="btn-ghost px-2.5 py-1 text-xs">Mark mastered</button></form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>

        <div className="space-y-6">
          <form action={updateStudent} className="card space-y-3 p-5">
            <h2 className="font-medium">Student settings</h2>
            <input type="hidden" name="studentProfileId" value={s.id} />
            <label className="block text-sm">Display name<input name="displayName" defaultValue={s.displayName} className="input mt-1" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">Daily goal (min)<input name="practiceGoalMin" type="number" min={5} max={240} defaultValue={s.practiceGoalMin} className="input mt-1" /></label>
              <label className="block text-sm">Skill level<select name="skillLevel" defaultValue={s.skillLevel} className="input mt-1">{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isMinor" defaultChecked={s.isMinor} /> Under 13</label>
            {s.isMinor && (
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consentOffline" defaultChecked={!!s.guardianConsent} className="mt-1" /> Parental consent received {s.guardianConsent ? `(${s.guardianConsent.toLocaleDateString()})` : "(e.g. signed form)"}</label>
            )}
            <button className="btn-primary">Save</button>
          </form>

          <div className="card space-y-3 p-5">
            <h2 className="font-medium">Parents & guardians</h2>
            <ul className="text-sm">{s.guardians.map((g) => <li key={g.id}>{g.guardian.name} · {g.guardian.email}{g.consentGivenAt ? " · consent given" : ""}</li>)}{s.guardians.length === 0 && <li className="text-ink/50">None linked.</li>}</ul>
            <form action={inviteAction} className="space-y-2">
              <input type="hidden" name="returnTo" value={here} />
              <input type="hidden" name="role" value="GUARDIAN" />
              <input type="hidden" name="studentProfileId" value={s.id} />
              <input name="name" placeholder="Parent name" className="input" />
              <input name="email" type="email" required placeholder="Parent email" className="input" />
              <button className="btn-ghost w-full">Invite parent / guardian</button>
            </form>
          </div>

          {isAdmin && (
            <form action={assignTeacher} className="card space-y-2 p-5">
              <h2 className="font-medium">Teachers</h2>
              <p className="text-sm">{s.teachers.map((t) => t.teacher.user.name).join(", ") || "None assigned"}</p>
              <input type="hidden" name="studentProfileId" value={s.id} />
              <select name="teacherProfileId" className="input">{teachers.map((t) => <option key={t.id} value={t.id}>{t.user.name}</option>)}</select>
              <button className="btn-ghost w-full" disabled={!teachers.length}>Assign teacher</button>
            </form>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-medium">Assignments</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {r.assignments.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-2 rounded-lg bg-ink/5 p-3 dark:bg-white/5">
                <span><span className="font-medium">{a.lesson ? `Lesson ${a.lesson.number}: ${a.lesson.title}` : a.playbook?.title}</span>{a.classGroup && <span className="text-ink/60"> · via {a.classGroup.name}</span>}{a.goal && <span className="block text-ink/70">{a.goal}</span>}{a.dueAt && <span className="block text-xs text-ink/50">Due {a.dueAt.toLocaleDateString()}</span>}</span>
                {!a.classGroup && <form action={deleteAssignment}><input type="hidden" name="id" value={a.id} /><button className="text-xs text-red-700 hover:underline">Remove</button></form>}
              </li>
            ))}
            {r.assignments.length === 0 && <li className="text-ink/50">No assignments yet.</li>}
          </ul>
          <div className="mt-4 border-t border-ink/10 pt-4 dark:border-white/10"><AssignmentForm tenantId={ctx.tenant.id} fixedTarget={`student:${s.id}`} returnTo={here} /></div>
        </div>
        <div className="card p-5">
          <h2 className="font-medium">Recordings</h2>
          <ul className="mt-3 space-y-4">
            {r.recordings.slice(0, 10).map((rec) => (
              <li key={rec.id} className="text-sm">
                <p>Lesson {rec.lesson.number}: {rec.lesson.title} · {rec.createdAt.toLocaleDateString()} · {formatDuration(rec.durationSec)} · <span className="text-gold">{rec.status.toLowerCase()}</span></p>
                <audio controls preload="none" src={`/api/recordings/${rec.id}/audio`} className="mt-1 w-full" />
                {rec.feedback.map((f) => <p key={f.id} className="mt-1 rounded-lg bg-gold-soft/40 p-2 text-xs dark:bg-white/5">{f.teacher.name}: {f.body}</p>)}
              </li>
            ))}
            {r.recordings.length === 0 && <li className="text-sm text-ink/50">No recordings yet.</li>}
          </ul>
          {r.recordings.some((x) => x.status === "SUBMITTED") && <Link href="/teach/review" className="btn-gold mt-4">Review submitted recordings</Link>}
        </div>
      </div>
    </div>
  );
}
