import Link from "next/link";
import { PlaybookCover, hasCoverArt } from "@/components/PlaybookCover";
import { notFound } from "next/navigation";
import type { LessonStatus } from "@prisma/client";
import { requireContext, HttpError } from "@/lib/context";
import { db } from "@/lib/db";
import { loadPlaybookForTenant, isUnlocked, completionPct, STATUS_LABEL, DONE_STATUSES } from "@/lib/curriculum";

export default async function PlaybookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireContext();
  let data;
  try {
    data = await loadPlaybookForTenant(ctx.tenant.id, slug);
  } catch (e) {
    if (e instanceof HttpError) notFound();
    throw e;
  }
  const { playbook, edition } = data;
  const progress = ctx.studentProfileId
    ? await db.studentProgress.findMany({ where: { studentProfileId: ctx.studentProfileId, lessonId: { in: edition.lessons.map((l) => l.id) } } })
    : [];
  const status = new Map<string, LessonStatus>(progress.map((p) => [p.lessonId, p.status]));
  const isStaff = ctx.user.isSuperAdmin || ctx.roles.some((r) => r !== "STUDENT" && r !== "GUARDIAN");
  const pct = completionPct([...status.values()], edition.lessons.length);
  const done = [...status.values()].filter((s) => DONE_STATUSES.includes(s)).length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-6 p-8 text-white sm:flex-row sm:items-end" style={{ background: playbook.coverColor }}>
          {hasCoverArt(playbook.slug) && <PlaybookCover slug={playbook.slug} title={playbook.title} className="w-36 shrink-0 rounded-xl shadow-lg ring-1 ring-white/20 sm:w-44" />}
          <div>
          <p className="text-xs uppercase tracking-[0.2em] text-gold-soft">{playbook.levelLabel}</p>
          <h1 className="mt-2 font-serif text-5xl font-semibold">{playbook.title}</h1>
          <p className="mt-2 max-w-2xl text-white/80">{playbook.description}</p>
          <p className="mt-4 text-sm text-white/70">By {playbook.author} · Published by {playbook.publisher} · {edition.version}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 p-5">
          <div className="h-2.5 flex-1 rounded-full bg-ink/10 dark:bg-white/10"><div className="h-2.5 rounded-full bg-gold" style={{ width: `${pct}%` }} /></div>
          <span className="text-sm">{done} of {edition.lessons.length} completed</span>
        </div>
      </div>

      <ol className="mt-8 space-y-3">
        {edition.lessons.map((l) => {
          const s = status.get(l.id) ?? "NOT_STARTED";
          const open = !ctx.studentProfileId || isStaff || isUnlocked(l, status, edition.sequentialUnlock);
          const inner = (
            <>
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full font-serif text-lg ${DONE_STATUSES.includes(s) ? "bg-gold text-white" : "bg-ink/5 dark:bg-white/10"}`}>
                {DONE_STATUSES.includes(s) ? "✓" : String(l.number).padStart(2, "0")}
              </span>
              <span className="flex-1">
                <span className="block font-medium">{l.title}</span>
                <span className="block text-sm text-ink/60 dark:text-gray-400">{l.objective}</span>
              </span>
              <span className="text-xs text-ink/60 dark:text-gray-400">{open ? STATUS_LABEL[s] : "🔒 Locked"}</span>
            </>
          );
          return (
            <li key={l.id}>
              {open ? (
                <Link href={`/playbooks/${playbook.slug}/lessons/${l.number}`} className="card flex items-center gap-4 p-4 transition hover:border-gold">{inner}</Link>
              ) : (
                <div className="card flex items-center gap-4 p-4 opacity-60" title="Practice the previous lesson to unlock">{inner}</div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-6 text-center text-xs text-ink/50 dark:text-gray-500">{edition.copyrightNotice}</p>
    </div>
  );
}
