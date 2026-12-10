import Link from "next/link";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { studentScope } from "@/lib/teaching";
import { formatDuration } from "@/components/lesson/recording";
import { ReviewForm } from "@/components/teach/ReviewForm";
import { approveProgress } from "../actions";

export const metadata = { title: "Review" };

export default async function Review() {
  const ctx = await requireContext();
  const scope = await studentScope(ctx);
  const [queue, approvals, recent] = await Promise.all([
    db.practiceRecording.findMany({ where: { tenantId: ctx.tenant.id, status: "SUBMITTED", deletedAt: null, student: scope }, include: { student: true, lesson: true }, orderBy: { submittedAt: "asc" } }),
    db.studentProgress.findMany({ where: { tenantId: ctx.tenant.id, status: "TEACHER_REVIEW_REQUIRED", student: scope }, include: { student: true, lesson: true } }),
    db.teacherFeedback.findMany({ where: { tenantId: ctx.tenant.id, recording: { student: scope } }, include: { recording: { include: { student: true, lesson: true } }, teacher: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <h2 className="font-serif text-2xl font-semibold">Recordings to review ({queue.length})</h2>
        {queue.length === 0 && <p className="card p-5 text-sm text-ink/50">You’re all caught up.</p>}
        {queue.map((r) => (
          <div key={r.id} className="card p-5">
            <p className="font-medium"><Link href={`/teach/students/${r.studentProfileId}`} className="hover:underline">{r.student.displayName}</Link> · Lesson {r.lesson.number}: {r.lesson.title}</p>
            <p className="text-xs text-ink/60">Submitted {r.submittedAt?.toLocaleString()} · {formatDuration(r.durationSec)}</p>
            <audio controls preload="none" src={`/api/recordings/${r.id}/audio`} className="mt-2 w-full" />
            <ReviewForm recordingId={r.id} />
          </div>
        ))}
      </div>
      <div className="space-y-6">
        <div className="card p-5">
          <h2 className="font-medium">Completions awaiting approval ({approvals.length})</h2>
          <ul className="mt-3 divide-y divide-ink/10 text-sm dark:divide-white/10">
            {approvals.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                <span>{p.student.displayName} · {p.lesson.title}</span>
                <form action={approveProgress}><input type="hidden" name="progressId" value={p.id} /><button className="btn-gold px-3 py-1 text-xs">Approve</button></form>
              </li>
            ))}
            {approvals.length === 0 && <li className="py-2 text-ink/50">Nothing waiting.</li>}
          </ul>
        </div>
        <div className="card p-5">
          <h2 className="font-medium">Recent feedback</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {recent.map((f) => (
              <li key={f.id}><p className="text-xs text-ink/60">{f.recording?.student.displayName} · {f.recording?.lesson.title} · {f.teacher.name}</p><p>{f.body}</p>{f.audioKey && <audio controls preload="none" src={`/api/feedback/${f.id}/audio`} className="mt-1 h-8 w-full" />}</li>
            ))}
            {recent.length === 0 && <li className="text-ink/50">No feedback yet.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
