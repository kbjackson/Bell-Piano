import { db } from "./db";
import { entitledPlaybooks, completionPct, DONE_STATUSES } from "./curriculum";
import { practiceStreak } from "./stats";

/** Everything needed for a student progress report or detail page. */
export async function studentReport(tenantId: string, studentProfileId: string, days = 30) {
  const since = new Date(Date.now() - days * 864e5);
  const [student, books, progress, sessions, recordings, feedback, assignments] = await Promise.all([
    db.studentProfile.findUniqueOrThrow({ where: { id: studentProfileId }, include: { user: { select: { email: true, name: true } }, guardians: { include: { guardian: { select: { name: true, email: true } } } }, teachers: { include: { teacher: { include: { user: { select: { name: true } } } } } }, classes: { include: { classGroup: true } } } }),
    entitledPlaybooks(tenantId),
    db.studentProgress.findMany({ where: { studentProfileId } }),
    db.practiceSession.findMany({ where: { studentProfileId }, orderBy: { startedAt: "asc" } }),
    db.practiceRecording.findMany({ where: { studentProfileId, deletedAt: null }, include: { lesson: true, feedback: { include: { teacher: { select: { name: true } } }, orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" } }),
    db.teacherFeedback.findMany({ where: { tenantId, OR: [{ recording: { studentProfileId } }, { progress: { studentProfileId } }] }, include: { teacher: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    db.lessonAssignment.findMany({ where: { tenantId, OR: [{ studentProfileId }, { classGroup: { members: { some: { studentProfileId } } } }] }, include: { lesson: true, playbook: true, classGroup: true, assignedBy: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
  ]);
  const byLesson = new Map(progress.map((p) => [p.lessonId, p]));
  const playbooks = books.map((b) => {
    const lessons = b.editions[0].lessons.map((l) => ({ ...l, progress: byLesson.get(l.id) ?? null }));
    return { id: b.id, slug: b.slug, title: b.title, lessons, pct: completionPct(lessons.map((l) => l.progress?.status ?? "NOT_STARTED"), lessons.length) };
  });
  // daily practice minutes for the last `days`
  const daily: { date: string; minutes: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    daily.push({ date: d, minutes: 0 });
  }
  const idx = new Map(daily.map((d, i) => [d.date, i]));
  for (const s of sessions) {
    const i = idx.get(s.startedAt.toISOString().slice(0, 10));
    if (i !== undefined) daily[i].minutes += Math.round(s.durationSec / 60);
  }
  const periodSessions = sessions.filter((s) => s.startedAt >= since);
  return {
    student,
    playbooks,
    daily,
    totals: {
      totalSeconds: progress.reduce((a, p) => a + p.practiceSeconds, 0),
      periodSeconds: periodSessions.reduce((a, s) => a + s.durationSec, 0),
      daysPracticed: new Set(periodSessions.map((s) => s.startedAt.toISOString().slice(0, 10))).size,
      streak: practiceStreak(sessions.map((s) => s.startedAt)),
      completed: progress.filter((p) => DONE_STATUSES.includes(p.status)).length,
      recordings: recordings.length,
    },
    recordings,
    feedback,
    assignments,
    awaitingApproval: progress.filter((p) => p.status === "TEACHER_REVIEW_REQUIRED"),
  };
}

export function csvEscape(v: unknown) {
  const s = v === null || v === undefined ? "" : String(v);
  // Neutralise spreadsheet formula injection and quote when needed
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: unknown[][]) {
  return rows.map((r) => r.map(csvEscape).join(",")).join("\r\n") + "\r\n";
}
