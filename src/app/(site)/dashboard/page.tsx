import Link from "next/link";
import { requireContext, type Ctx } from "@/lib/context";
import { db } from "@/lib/db";
import { entitledPlaybooks, completionPct, STATUS_LABEL, DONE_STATUSES } from "@/lib/curriculum";
import { ROLE_LABEL } from "@/lib/roles";
import { practiceStreak, badges } from "@/lib/stats";
import { formatDuration } from "@/components/lesson/recording";
import { reviewRecording, approveLesson, updateTenantSettings, setEditionStatus } from "./actions";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const ctx = await requireContext();
  const roleNames = [ctx.user.isSuperAdmin ? ROLE_LABEL.SUPER_ADMIN : null, ...ctx.roles.map((r) => ROLE_LABEL[r])].filter(Boolean);
  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6">
      <div>
        <p className="label">{ctx.tenant.brandName ?? ctx.tenant.name} · {roleNames.join(" · ")}</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold">Welcome, {ctx.user.name.split(" ")[0]}</h1>
      </div>
      {ctx.studentProfileId && <StudentDashboard ctx={ctx} spId={ctx.studentProfileId} />}
      {(ctx.roles.includes("TEACHER") || ctx.roles.includes("SCHOOL_ADMIN")) && <TeacherDashboard ctx={ctx} />}
      {ctx.roles.includes("GUARDIAN") && <GuardianDashboard ctx={ctx} />}
      {ctx.roles.includes("SCHOOL_ADMIN") && <AdminPanel ctx={ctx} />}
      {(ctx.roles.includes("CONTENT_MANAGER") || ctx.user.isSuperAdmin) && <CurriculumPanel />}
      {ctx.user.isSuperAdmin && <PlatformPanel />}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs uppercase tracking-wider text-ink/60 dark:text-gray-400">{label}</p>
      <p className="mt-1 font-serif text-3xl font-semibold">{value}</p>
      {sub && <p className="text-xs text-ink/50 dark:text-gray-500">{sub}</p>}
    </div>
  );
}

async function StudentDashboard({ ctx, spId }: { ctx: Ctx; spId: string }) {
  const weekAgo = new Date(Date.now() - 7 * 864e5);
  const [books, progress, sessions, recCount, recentRecs, feedback, assignments, me] = await Promise.all([
    entitledPlaybooks(ctx.tenant.id),
    db.studentProgress.findMany({ where: { studentProfileId: spId }, include: { lesson: { include: { edition: { include: { playbook: true } } } } }, orderBy: { updatedAt: "desc" } }),
    db.practiceSession.findMany({ where: { studentProfileId: spId, startedAt: { gte: new Date(Date.now() - 400 * 864e5) } }, select: { startedAt: true, durationSec: true } }),
    db.practiceRecording.count({ where: { studentProfileId: spId, deletedAt: null } }),
    db.practiceRecording.findMany({ where: { studentProfileId: spId, deletedAt: null }, include: { lesson: true }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.teacherFeedback.findMany({ where: { tenantId: ctx.tenant.id, recording: { studentProfileId: spId } }, include: { teacher: true, recording: { include: { lesson: true } } }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.lessonAssignment.findMany({ where: { studentProfileId: spId }, include: { playbook: true, lesson: true }, orderBy: { dueAt: "asc" } }),
    db.user.findUnique({ where: { id: ctx.user.id }, include: {} }),
  ]);
  const totalSeconds = progress.reduce((s, p) => s + p.practiceSeconds, 0);
  const weekSeconds = sessions.filter((s) => s.startedAt >= weekAgo).reduce((s, x) => s + x.durationSec, 0);
  const streak = practiceStreak(sessions.map((s) => s.startedAt));
  const done = progress.filter((p) => DONE_STATUSES.includes(p.status));
  const book = books[0];
  const total = book?.editions[0].lessons.length ?? 0;
  const lastLesson = progress.find((p) => p.lessonId === me?.lastLessonId)?.lesson ?? progress[0]?.lesson;
  const resume = lastLesson ? `/playbooks/${lastLesson.edition.playbook.slug}/lessons/${lastLesson.number}` : book ? `/playbooks/${book.slug}/lessons/1` : "/playbooks";
  const earned = badges({ completed: done.length, recordings: recCount, streak, totalSeconds, total });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-serif text-3xl font-semibold">My practice</h2>
        <Link href={resume} className="btn-gold px-6 py-3">Resume last lesson{lastLesson ? `: ${lastLesson.title}` : ""}</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Practice this week" value={formatDuration(weekSeconds)} sub={`${formatDuration(totalSeconds)} total`} />
        <Stat label="Practice streak" value={`${streak} day${streak === 1 ? "" : "s"}`} />
        <Stat label="Lessons completed" value={done.length} sub={total ? `${completionPct(done.map((d) => d.status), total)}% of ${book.title}` : undefined} />
        <Stat label="Saved recordings" value={recCount} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h3 className="font-medium">Current playbooks</h3>
          <ul className="mt-3 space-y-3">
            {books.map((b) => {
              const ls = b.editions[0].lessons;
              const pct = completionPct(progress.filter((p) => ls.some((l) => l.id === p.lessonId)).map((p) => p.status), ls.length);
              return (
                <li key={b.id}>
                  <Link href={`/playbooks/${b.slug}`} className="flex items-center gap-4 rounded-xl p-2 hover:bg-ink/5 dark:hover:bg-white/5">
                    <span className="h-14 w-11 shrink-0 rounded" style={{ background: b.coverColor }} />
                    <span className="flex-1"><span className="block font-medium">{b.title}</span><span className="mt-1 block h-2 rounded-full bg-ink/10 dark:bg-white/10"><span className="block h-2 rounded-full bg-gold" style={{ width: `${pct}%` }} /></span></span>
                    <span className="text-sm tabular-nums">{pct}%</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <h3 className="mt-6 font-medium">Recently completed</h3>
          {done.length === 0 ? <p className="mt-2 text-sm text-ink/50">Nothing yet — your first lesson is waiting!</p> : (
            <ul className="mt-2 divide-y divide-ink/10 text-sm dark:divide-white/10">
              {done.slice(0, 5).map((p) => <li key={p.id} className="flex justify-between py-2"><span>Lesson {p.lesson.number}: {p.lesson.title}</span><span className="text-gold">{STATUS_LABEL[p.status]}</span></li>)}
            </ul>
          )}
        </div>
        <div className="space-y-6">
          <div className="card p-5">
            <h3 className="font-medium">Assignments</h3>
            {assignments.length === 0 ? <p className="mt-2 text-sm text-ink/50">No assignments right now.</p> : (
              <ul className="mt-2 space-y-2 text-sm">
                {assignments.map((a) => (
                  <li key={a.id} className="rounded-lg bg-ink/5 p-3 dark:bg-white/5">
                    <p className="font-medium">{a.lesson?.title ?? a.playbook?.title}</p>
                    {a.goal && <p className="text-ink/70 dark:text-gray-300">{a.goal}</p>}
                    {a.dueAt && <p className="text-xs text-ink/50">Due {a.dueAt.toLocaleDateString()}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card p-5">
            <h3 className="font-medium">Teacher feedback</h3>
            {feedback.length === 0 ? <p className="mt-2 text-sm text-ink/50">No feedback yet.</p> : (
              <ul className="mt-2 space-y-2 text-sm">{feedback.map((f) => <li key={f.id} className="rounded-lg bg-gold-soft/40 p-3 dark:bg-white/5"><p>{f.body}</p><p className="mt-1 text-xs text-ink/60">{f.teacher.name} · {f.recording?.lesson.title}</p></li>)}</ul>
            )}
          </div>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="font-medium">Recent recordings</h3>
          {recentRecs.length === 0 ? <p className="mt-2 text-sm text-ink/50">Record yourself in any lesson to hear your progress.</p> : (
            <ul className="mt-2 space-y-3">{recentRecs.map((r) => <li key={r.id} className="text-sm"><p>{r.lesson.title} · {r.createdAt.toLocaleDateString()}</p><audio controls preload="none" src={`/api/recordings/${r.id}/audio`} className="mt-1 w-full" /></li>)}</ul>
          )}
        </div>
        <div className="card p-5">
          <h3 className="font-medium">Achievements</h3>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {earned.map((b) => (
              <li key={b.id} title={b.hint} className={`rounded-xl border p-3 text-center text-sm ${b.earned ? "border-gold bg-gold-soft/40 dark:bg-gold/10" : "border-ink/10 opacity-50 dark:border-white/10"}`}>
                <span className="block text-2xl">{b.earned ? "🏅" : "○"}</span>{b.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

async function TeacherDashboard({ ctx }: { ctx: Ctx }) {
  const isAdmin = ctx.roles.includes("SCHOOL_ADMIN");
  const tp = await db.teacherProfile.findUnique({ where: { tenantId_userId: { tenantId: ctx.tenant.id, userId: ctx.user.id } } });
  const studentFilter = isAdmin || !tp ? { tenantId: ctx.tenant.id } : { tenantId: ctx.tenant.id, teachers: { some: { teacherProfileId: tp.id } } };
  const [students, toReview, approvals, lessonCount] = await Promise.all([
    db.studentProfile.findMany({ where: studentFilter, include: { progress: true, sessions: { where: { startedAt: { gte: new Date(Date.now() - 7 * 864e5) } } } }, orderBy: { displayName: "asc" } }),
    db.practiceRecording.findMany({ where: { tenantId: ctx.tenant.id, status: "SUBMITTED", deletedAt: null, student: studentFilter }, include: { student: true, lesson: true }, orderBy: { submittedAt: "asc" } }),
    db.studentProgress.findMany({ where: { tenantId: ctx.tenant.id, status: "TEACHER_REVIEW_REQUIRED", student: studentFilter }, include: { student: true, lesson: true } }),
    db.lesson.count({ where: { edition: { playbook: { slug: "foundations" }, isCurrent: true } } }),
  ]);
  return (
    <section className="space-y-6">
      <h2 className="font-serif text-3xl font-semibold">{isAdmin ? "Studio students" : "My students"}</h2>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-ink/60 dark:text-gray-400"><tr><th className="p-4">Student</th><th className="p-4">Progress</th><th className="p-4">Practice (7 days)</th><th className="p-4">Awaiting review</th></tr></thead>
          <tbody className="divide-y divide-ink/10 dark:divide-white/10">
            {students.map((s) => {
              const pct = completionPct(s.progress.map((p) => p.status), lessonCount);
              return (
                <tr key={s.id}>
                  <td className="p-4 font-medium">{s.displayName}</td>
                  <td className="p-4"><div className="flex items-center gap-2"><div className="h-2 w-32 rounded-full bg-ink/10 dark:bg-white/10"><div className="h-2 rounded-full bg-gold" style={{ width: `${pct}%` }} /></div>{pct}%</div></td>
                  <td className="p-4 tabular-nums">{formatDuration(s.sessions.reduce((a, x) => a + x.durationSec, 0))}</td>
                  <td className="p-4">{toReview.filter((r) => r.studentProfileId === s.id).length}</td>
                </tr>
              );
            })}
            {students.length === 0 && <tr><td colSpan={4} className="p-4 text-ink/50">No students yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="font-medium">Recordings to review ({toReview.length})</h3>
          {toReview.length === 0 ? <p className="mt-2 text-sm text-ink/50">You’re all caught up.</p> : (
            <ul className="mt-3 space-y-4">
              {toReview.map((r) => (
                <li key={r.id} className="rounded-xl border border-ink/10 p-4 dark:border-white/10">
                  <p className="text-sm font-medium">{r.student.displayName} · Lesson {r.lesson.number}: {r.lesson.title}</p>
                  <p className="text-xs text-ink/60">Submitted {r.submittedAt?.toLocaleString()} · {formatDuration(r.durationSec)}</p>
                  <audio controls preload="none" src={`/api/recordings/${r.id}/audio`} className="mt-2 w-full" />
                  <form action={reviewRecording} className="mt-3 space-y-2">
                    <input type="hidden" name="recordingId" value={r.id} />
                    <textarea name="body" required className="input min-h-20" placeholder="Written feedback for the student…" />
                    <div className="flex flex-wrap gap-2">
                      <button name="decision" value="approve" className="btn-gold px-3 py-1.5">Approve lesson</button>
                      <button name="decision" value="more" className="btn-ghost px-3 py-1.5">Request more practice</button>
                      <button name="decision" value="comment" className="btn-ghost px-3 py-1.5">Comment only</button>
                    </div>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card p-5">
          <h3 className="font-medium">Completions awaiting approval ({approvals.length})</h3>
          {approvals.length === 0 ? <p className="mt-2 text-sm text-ink/50">Nothing waiting.</p> : (
            <ul className="mt-3 divide-y divide-ink/10 dark:divide-white/10">
              {approvals.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                  <span>{p.student.displayName} · {p.lesson.title}</span>
                  <form action={approveLesson}><input type="hidden" name="progressId" value={p.id} /><button className="btn-gold px-3 py-1">Approve</button></form>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 text-xs text-ink/50">Class management, assignments and progress reports arrive in Phase 2.</p>
        </div>
      </div>
    </section>
  );
}

async function GuardianDashboard({ ctx }: { ctx: Ctx }) {
  const links = await db.guardianRelationship.findMany({
    where: { guardianUserId: ctx.user.id, tenantId: ctx.tenant.id },
    include: { student: { include: { progress: { include: { lesson: true }, orderBy: { updatedAt: "desc" } }, sessions: { where: { startedAt: { gte: new Date(Date.now() - 7 * 864e5) } } } } } },
  });
  return (
    <section className="space-y-4">
      <h2 className="font-serif text-3xl font-semibold">My children</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {links.map(({ student: s }) => (
          <div key={s.id} className="card p-5">
            <p className="font-medium">{s.displayName}</p>
            <p className="text-sm text-ink/60">Practice this week: {formatDuration(s.sessions.reduce((a, x) => a + x.durationSec, 0))} · Goal {s.practiceGoalMin} min/day</p>
            <ul className="mt-3 divide-y divide-ink/10 text-sm dark:divide-white/10">
              {s.progress.slice(0, 5).map((p) => <li key={p.id} className="flex justify-between py-1.5"><span>{p.lesson.title}</span><span className="text-ink/60">{STATUS_LABEL[p.status]}</span></li>)}
              {s.progress.length === 0 && <li className="py-1.5 text-ink/50">No lessons started yet.</li>}
            </ul>
          </div>
        ))}
        {links.length === 0 && <p className="text-sm text-ink/50">No linked students.</p>}
      </div>
    </section>
  );
}

async function AdminPanel({ ctx }: { ctx: Ctx }) {
  const [tenant, students, teachers, sub, storage] = await Promise.all([
    db.tenant.findUniqueOrThrow({ where: { id: ctx.tenant.id } }),
    db.studentProfile.count({ where: { tenantId: ctx.tenant.id } }),
    db.tenantMembership.count({ where: { tenantId: ctx.tenant.id, role: "TEACHER" } }),
    db.subscription.findFirst({ where: { tenantId: ctx.tenant.id }, orderBy: { createdAt: "desc" } }),
    db.practiceRecording.aggregate({ where: { tenantId: ctx.tenant.id, deletedAt: null }, _sum: { sizeBytes: true } }),
  ]);
  const usedMb = ((storage._sum.sizeBytes ?? 0) / 1048576).toFixed(1);
  return (
    <section className="space-y-4">
      <h2 className="font-serif text-3xl font-semibold">Studio administration</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Students" value={students} sub={sub ? `${sub.seatLimit} seats on plan` : undefined} />
        <Stat label="Teachers" value={teachers} />
        <Stat label="Subscription" value={sub ? sub.plan : "None"} sub={sub ? `${sub.status}${sub.trialEndsAt ? ` · trial ends ${sub.trialEndsAt.toLocaleDateString()}` : ""}` : undefined} />
        <Stat label="Recording storage" value={`${usedMb} MB`} sub={`of ${tenant.storageLimitMb} MB`} />
      </div>
      <form action={updateTenantSettings} className="card space-y-4 p-5">
        <h3 className="font-medium">Studio settings</h3>
        <label className="block text-sm">Studio display name (shown alongside Bell Piano)<input name="brandName" defaultValue={tenant.brandName ?? ""} className="input mt-1 max-w-md" /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="requireTeacherApproval" defaultChecked={tenant.requireTeacherApproval} /> Require teacher approval before a lesson counts as completed</label>
        <button className="btn-primary">Save settings</button>
      </form>
    </section>
  );
}

async function CurriculumPanel() {
  const books = await db.playbook.findMany({ orderBy: [{ level: "asc" }], include: { editions: { include: { _count: { select: { lessons: true } } } } } });
  return (
    <section className="space-y-4">
      <h2 className="font-serif text-3xl font-semibold">Curriculum</h2>
      <div className="card divide-y divide-ink/10 dark:divide-white/10">
        {books.map((b) => b.editions.map((e) => (
          <div key={e.id} className="flex flex-wrap items-center gap-4 p-4 text-sm">
            <span className="h-10 w-8 rounded" style={{ background: b.coverColor }} />
            <span className="flex-1"><span className="block font-medium">{b.title}</span><span className="text-ink/60">{e.version} · {e._count.lessons} lessons</span></span>
            <span className={`rounded-full px-2.5 py-1 text-xs ${e.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-800" : "bg-ink/5 dark:bg-white/10"}`}>{e.status}</span>
            <form action={setEditionStatus}>
              <input type="hidden" name="editionId" value={e.id} />
              <input type="hidden" name="status" value={e.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"} />
              <button className="btn-ghost px-3 py-1" disabled={e._count.lessons === 0}>{e.status === "PUBLISHED" ? "Unpublish" : "Publish"}</button>
            </form>
          </div>
        )))}
      </div>
      <p className="text-xs text-ink/50">The full curriculum editor (uploads, drag-and-drop ordering, previews and editions) arrives in Phase 2.</p>
    </section>
  );
}

async function PlatformPanel() {
  const tenants = await db.tenant.findMany({ include: { _count: { select: { memberships: true, studentProfiles: true } }, subscriptions: { take: 1, orderBy: { createdAt: "desc" } } }, orderBy: { createdAt: "asc" } });
  return (
    <section className="space-y-4">
      <h2 className="font-serif text-3xl font-semibold">Platform tenants</h2>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-ink/60"><tr><th className="p-4">Tenant</th><th className="p-4">Type</th><th className="p-4">Members</th><th className="p-4">Students</th><th className="p-4">Plan</th></tr></thead>
          <tbody className="divide-y divide-ink/10 dark:divide-white/10">
            {tenants.map((t) => (
              <tr key={t.id}><td className="p-4 font-medium">{t.name}</td><td className="p-4">{t.kind}</td><td className="p-4">{t._count.memberships}</td><td className="p-4">{t._count.studentProfiles}</td><td className="p-4">{t.subscriptions[0] ? `${t.subscriptions[0].plan} (${t.subscriptions[0].status})` : "—"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
