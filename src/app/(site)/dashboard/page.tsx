import { isUnder18 } from "@/lib/profile";
import Link from "next/link";
import { PlaybookCover } from "@/components/PlaybookCover";
import { requireContext, type Ctx } from "@/lib/context";
import { db } from "@/lib/db";
import { entitledPlaybooks, completionPct, STATUS_LABEL, DONE_STATUSES } from "@/lib/curriculum";
import { ROLE_LABEL } from "@/lib/roles";
import { practiceStreak, badges } from "@/lib/stats";
import { formatDuration } from "@/components/lesson/recording";
import { updateTenantSettings, giveConsent } from "./actions";
import { studentScope } from "@/lib/teaching";
import { describeState } from "@/lib/billing/subscriptions";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const ctx = await requireContext();
  const roleNames = [ctx.user.isSuperAdmin ? ROLE_LABEL.SUPER_ADMIN : null, ...ctx.roles.map((r) => ROLE_LABEL[r])].filter(Boolean);
  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6">
      <div className="dark brand-band overflow-hidden rounded-3xl px-6 py-9 shadow-[0_30px_60px_-30px_rgb(16_20_31/0.6)] sm:px-10 sm:py-12">
        <p className="label">{ctx.tenant.brandName ?? ctx.tenant.name} · {roleNames.join(" · ")}</p>
        <h1 className="mt-3 font-serif text-4xl font-semibold text-white sm:text-5xl">Welcome, <span className="gold-text pr-1">{ctx.user.name.split(" ")[0]}</span></h1>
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
    <div className="card stat-card p-5">
      <p className="stat-label">{label}</p>
      <p className="font-serif font-semibold">{value}</p>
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
    db.lessonAssignment.findMany({ where: { tenantId: ctx.tenant.id, OR: [{ studentProfileId: spId }, { classGroup: { members: { some: { studentProfileId: spId } } } }] }, include: { playbook: true, lesson: true, classGroup: true }, orderBy: { dueAt: "asc" } }),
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
        <div className="flex flex-wrap gap-2">
          <Link href={`/messages/${spId}`} className="btn-ghost px-5 py-3">Messages</Link>
          <Link href={resume} className="btn-gold px-6 py-3">Resume last lesson{lastLesson ? `: ${lastLesson.title}` : ""}</Link>
        </div>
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
                    <PlaybookCover slug={b.slug} title={b.title} coverColor={b.coverColor} size="thumb" className="!w-11 shrink-0 rounded" />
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
              <ul className="mt-2 space-y-2 text-sm">{feedback.map((f) => <li key={f.id} className="rounded-lg bg-gold-soft/40 p-3 dark:bg-white/5"><p>{f.body}</p>{f.audioKey && <audio controls preload="none" src={`/api/feedback/${f.id}/audio`} className="mt-1 h-8 w-full" />}<p className="mt-1 text-xs text-ink/60">{f.teacher.name} · {f.recording?.lesson.title}</p></li>)}</ul>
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
  const scope = await studentScope(ctx);
  const [students, toReview, approvals] = await Promise.all([
    db.studentProfile.count({ where: scope }),
    db.practiceRecording.count({ where: { tenantId: ctx.tenant.id, status: "SUBMITTED", deletedAt: null, student: scope } }),
    db.studentProgress.count({ where: { tenantId: ctx.tenant.id, status: "TEACHER_REVIEW_REQUIRED", student: scope } }),
  ]);
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-3xl font-semibold">Teaching</h2>
        <Link href="/teach" className="btn-primary">Open teaching tools</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/teach/students" className="card stat-card p-5"><p className="stat-label">Students</p><p className="mt-1 font-serif text-3xl font-semibold">{students}</p></Link>
        <Link href="/teach/review" className="card stat-card p-5"><p className="stat-label">Recordings to review</p><p className="mt-1 font-serif text-3xl font-semibold">{toReview}</p></Link>
        <Link href="/teach/review" className="card stat-card p-5"><p className="stat-label">Completions to approve</p><p className="mt-1 font-serif text-3xl font-semibold">{approvals}</p></Link>
      </div>
    </section>
  );
}

async function GuardianDashboard({ ctx }: { ctx: Ctx }) {
  const links = await db.guardianRelationship.findMany({
    where: { guardianUserId: ctx.user.id, tenantId: ctx.tenant.id },
    include: { student: { include: { user: { select: { dateOfBirth: true } }, progress: { include: { lesson: true }, orderBy: { updatedAt: "desc" } }, sessions: { where: { startedAt: { gte: new Date(Date.now() - 7 * 864e5) } } }, recordings: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 3, include: { lesson: true } } } } },
  });
  return (
    <section className="space-y-4">
      <h2 className="font-serif text-3xl font-semibold">My children</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {links.map(({ student: s, ...g }) => (
          <div key={s.id} className="card space-y-3 p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium">{s.displayName}</p>
                <p className="text-sm text-ink/60">Practice this week: {formatDuration(s.sessions.reduce((a, x) => a + x.durationSec, 0))} · Goal {s.practiceGoalMin} min/day</p>
              </div>
              <div className="flex gap-2">
                <Link href={`/family/${s.id}`} className="btn-ghost px-3 py-1.5 text-xs">Report</Link>
                <Link href={`/messages/${s.id}`} className="btn-ghost px-3 py-1.5 text-xs">Messages</Link>
              </div>
            </div>
            {isUnder18({ dateOfBirth: s.user?.dateOfBirth ?? null, anyMinorProfile: s.isMinor }) && !g.consentGivenAt && (
              <form action={giveConsent} className="rounded-xl bg-gold-soft/50 p-3 text-sm dark:bg-white/5">
                <input type="hidden" name="studentProfileId" value={s.id} />
                <p>{s.displayName} is under 18. As their parent or guardian, please approve their Bell Piano Academy account, including storing practice recordings so their teacher can listen and give feedback. Recordings are private to the student, their teachers and you, and can be deleted at any time.</p>
                <label className="mt-2 flex items-start gap-2"><input type="checkbox" name="agree" required className="mt-1" /> I am {s.displayName}’s parent or legal guardian and I approve.</label>
                <button className="btn-primary mt-2">Approve</button>
              </form>
            )}
            <ul className="divide-y divide-ink/10 text-sm dark:divide-white/10">
              {s.progress.slice(0, 5).map((p) => <li key={p.id} className="flex justify-between py-1.5"><span>{p.lesson.title}</span><span className="text-ink/60">{STATUS_LABEL[p.status]}</span></li>)}
              {s.progress.length === 0 && <li className="py-1.5 text-ink/50">No lessons started yet.</li>}
            </ul>
            {s.recordings.map((r) => <div key={r.id} className="text-xs"><p className="text-ink/60">{r.lesson.title} · {r.createdAt.toLocaleDateString()}</p><audio controls preload="none" src={`/api/recordings/${r.id}/audio`} className="h-8 w-full" /></div>)}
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
    db.subscription.findFirst({ where: { tenantId: ctx.tenant.id }, include: { tier: true }, orderBy: { createdAt: "desc" } }),
    db.practiceRecording.aggregate({ where: { tenantId: ctx.tenant.id, deletedAt: null }, _sum: { sizeBytes: true } }),
  ]);
  const usedMb = ((storage._sum.sizeBytes ?? 0) / 1048576).toFixed(1);
  return (
    <section className="space-y-4">
      <h2 className="font-serif text-3xl font-semibold">Studio administration</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Students" value={students} sub={sub ? `${sub.seatLimit} seats on plan` : undefined} />
        <Stat label="Teachers" value={teachers} />
        <Stat label="Subscription" value={sub ? sub.tier.name : "None"} sub={sub ? [describeState(sub).label, describeState(sub).detail].filter(Boolean).join(" · ") : undefined} />
        <Stat label="Recording storage" value={`${usedMb} MB`} sub={`of ${tenant.storageLimitMb} MB`} />
      </div>
      <form action={updateTenantSettings} className="card space-y-4 p-5">
        <h3 className="font-medium">Studio settings</h3>
        <label className="block text-sm">Studio display name (shown alongside Bell Piano Academy)<input name="brandName" defaultValue={tenant.brandName ?? ""} className="input mt-1 max-w-md" /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="requireTeacherApproval" defaultChecked={tenant.requireTeacherApproval} /> Require teacher approval before a lesson counts as completed</label>
        <button className="btn-primary">Save settings</button>
      </form>
    </section>
  );
}

async function CurriculumPanel() {
  const [books, drafts] = await Promise.all([db.playbook.count(), db.playbookEdition.count({ where: { status: "DRAFT" } })]);
  return (
    <section className="space-y-4">
      <h2 className="font-serif text-3xl font-semibold">Curriculum</h2>
      <div className="card flex flex-wrap items-center gap-4 p-5 text-sm">
        <span className="flex-1">{books} playbook{books === 1 ? "" : "s"} · {drafts} draft edition{drafts === 1 ? "" : "s"}</span>
        <Link href="/curriculum" className="btn-primary">Open curriculum editor</Link>
      </div>
    </section>
  );
}

async function PlatformPanel() {
  const tenants = await db.tenant.findMany({ include: { _count: { select: { memberships: true, studentProfiles: true } }, subscriptions: { take: 1, include: { tier: true }, orderBy: { createdAt: "desc" } } }, orderBy: { createdAt: "asc" } });
  return (
    <section className="space-y-4">
      <h2 className="font-serif text-3xl font-semibold">Platform tenants</h2>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-ink/60"><tr><th className="p-4">Tenant</th><th className="p-4">Type</th><th className="p-4">Members</th><th className="p-4">Students</th><th className="p-4">Plan</th></tr></thead>
          <tbody className="divide-y divide-ink/10 dark:divide-white/10">
            {tenants.map((t) => (
              <tr key={t.id}><td className="p-4 font-medium">{t.name}</td><td className="p-4">{t.kind}</td><td className="p-4">{t._count.memberships}</td><td className="p-4">{t._count.studentProfiles}</td><td className="p-4">{t.subscriptions[0] ? <Link href={`/admin/accounts/${t.id}`} className="underline">{t.subscriptions[0].tier.name} ({describeState(t.subscriptions[0]).label})</Link> : <Link href={`/admin/accounts/${t.id}`} className="underline">—</Link>}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
