import type { studentReport } from "@/lib/reports";
import { STATUS_LABEL } from "@/lib/curriculum";
import { formatDuration } from "@/components/lesson/recording";
import { PracticeChart } from "@/components/PracticeChart";
import { PrintButton } from "@/components/PrintButton";

export function ReportView({ r, studio, preparedBy }: { r: Awaited<ReturnType<typeof studentReport>>; studio: string; preparedBy?: string }) {
  return (
    <article className="mx-auto max-w-3xl space-y-6 bg-white p-8 text-ink print:p-0 dark:bg-night-soft dark:text-gray-100">
      <header className="flex items-start justify-between border-b border-ink/10 pb-4">
        <div>
          <p className="label">Bell Piano Academy progress report</p>
          <h1 className="font-serif text-4xl font-semibold">{r.student.displayName}</h1>
          <p className="text-sm text-ink/60">{studio} · {new Date().toLocaleDateString()}{preparedBy ? ` · prepared by ${preparedBy}` : ""}</p>
        </div>
        <PrintButton />
      </header>
      <section className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><p className="text-xs uppercase text-ink/50">Practice, 30 days</p><p className="font-serif text-2xl">{formatDuration(r.totals.periodSeconds)}</p></div>
        <div><p className="text-xs uppercase text-ink/50">Days practiced</p><p className="font-serif text-2xl">{r.totals.daysPracticed} / 30</p></div>
        <div><p className="text-xs uppercase text-ink/50">Lessons completed</p><p className="font-serif text-2xl">{r.totals.completed}</p></div>
        <div><p className="text-xs uppercase text-ink/50">Recordings</p><p className="font-serif text-2xl">{r.totals.recordings}</p></div>
      </section>
      <section><h2 className="mb-2 font-medium">Daily practice</h2><PracticeChart daily={r.daily} goal={r.student.practiceGoalMin} /></section>
      {r.playbooks.map((pb) => (
        <section key={pb.id}>
          <h2 className="font-medium">{pb.title} — {pb.pct}% complete</h2>
          <table className="mt-2 w-full text-left text-sm">
            <tbody className="divide-y divide-ink/10">
              {pb.lessons.filter((l) => l.progress).map((l) => (
                <tr key={l.id}><td className="py-1.5 pr-2 tabular-nums">{l.number}</td><td className="py-1.5">{l.title}</td><td className="py-1.5">{STATUS_LABEL[l.progress!.status]}</td><td className="py-1.5 text-right tabular-nums">{formatDuration(l.progress!.practiceSeconds)}</td></tr>
              ))}
            </tbody>
          </table>
          {pb.lessons.every((l) => !l.progress) && <p className="text-sm text-ink/50">Not started yet.</p>}
        </section>
      ))}
      {r.feedback.length > 0 && (
        <section>
          <h2 className="font-medium">Teacher comments</h2>
          <ul className="mt-2 space-y-2 text-sm">{r.feedback.slice(0, 8).map((f) => <li key={f.id}><span className="text-ink/60">{f.createdAt.toLocaleDateString()} · {f.teacher.name}:</span> {f.body}</li>)}</ul>
        </section>
      )}
      <footer className="border-t border-ink/10 pt-3 text-xs text-ink/50">© {new Date().getFullYear()} Susan Staples Bell Music Company. All rights reserved.</footer>
    </article>
  );
}
