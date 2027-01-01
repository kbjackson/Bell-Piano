import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Flash } from "@/components/Flash";
import { StatusBadge } from "@/components/curriculum/StatusBadge";
import { AssetManager } from "@/components/curriculum/AssetManager";
import { updateLesson, deleteLesson } from "../../actions";

const area = (name: string, label: string, value: string[] | undefined, hint = "One item per line") => (
  <label className="block">
    <span className="label">{label}</span>
    <textarea name={name} defaultValue={(value ?? []).join("\n")} rows={4} className="input mt-1" />
    <span className="text-xs text-ink/50 dark:text-white/50">{hint}</span>
  </label>
);

export default async function LessonEditor({ params, searchParams }: { params: Promise<{ lessonId: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ lessonId }, sp] = await Promise.all([params, searchParams]);
  const l = await db.lesson.findUnique({
    where: { id: lessonId },
    include: {
      instruction: true,
      sheetMusic: { orderBy: { sortOrder: "asc" } },
      referenceAudio: { orderBy: { createdAt: "asc" } },
      edition: { include: { playbook: true } },
      _count: { select: { progress: true, recordings: true } },
    },
  });
  if (!l) notFound();
  const i = l.instruction;
  const inUse = l._count.progress + l._count.recordings > 0;

  return (
    <div className="space-y-8">
      <div>
        <Link href={`/curriculum/editions/${l.editionId}`} className="text-sm text-ink/60 hover:underline dark:text-white/60">← {l.edition.playbook.title} · {l.edition.version}</Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-4xl font-semibold">Lesson {l.number}: {l.title}</h1>
          <StatusBadge status={l.edition.status} current={l.edition.isCurrent} />
          <Link href={`/curriculum/lessons/${l.id}/preview`} className="btn-ghost px-3 py-1">Preview as student</Link>
        </div>
      </div>
      <Flash sp={sp} />

      <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
        <form action={updateLesson} className="card space-y-5 p-6">
          <input type="hidden" name="id" value={l.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="label">Title</span><input name="title" defaultValue={l.title} required className="input mt-1" /></label>
            <label><span className="label">URL slug</span><input name="slug" defaultValue={l.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={60} title="Lowercase letters, numbers and dashes" className="input mt-1" /></label>
            <label><span className="label">Recommended tempo (BPM)</span><input name="recommendedTempo" type="number" min={20} max={300} defaultValue={l.recommendedTempo ?? ""} className="input mt-1" /></label>
            <label className="sm:col-span-2"><span className="label">Objective (one line)</span><input name="objective" defaultValue={l.objective} maxLength={200} className="input mt-1" /></label>
            <label className="sm:col-span-2"><span className="label">Description</span><textarea name="description" defaultValue={l.description} rows={3} maxLength={2000} className="input mt-1" /></label>
          </div>
          <h2 className="font-serif text-xl font-semibold">Instructions</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {area("objectives", "Lesson objectives", i?.objectives)}
            {area("skills", "Skills introduced", i?.skills)}
            {area("practiceTechniques", "Practice techniques", i?.practiceTechniques)}
            {area("commonMistakes", "Common mistakes", i?.commonMistakes)}
            <label><span className="label">Tempo guidance</span><input name="tempoNote" defaultValue={i?.tempoNote ?? ""} maxLength={300} className="input mt-1" /></label>
            <label><span className="label">Recommended repetitions</span><input name="repetitions" defaultValue={i?.repetitions ?? ""} maxLength={300} className="input mt-1" /></label>
            <label className="sm:col-span-2"><span className="label">Fingering guidance</span><textarea name="fingering" defaultValue={i?.fingering ?? ""} rows={2} maxLength={500} className="input mt-1" /></label>
            <label className="sm:col-span-2"><span className="label">Completion criteria</span><textarea name="completionCriteria" defaultValue={i?.completionCriteria ?? ""} rows={2} maxLength={500} className="input mt-1" /></label>
            <label className="sm:col-span-2"><span className="label">Video (YouTube or Vimeo link)</span><input name="videoUrl" defaultValue={i?.videoUrl ?? ""} maxLength={500} className="input mt-1" placeholder="https://www.youtube.com/watch?v=…" /></label>
          </div>
          <button className="btn-primary">Save lesson</button>
        </form>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="font-serif text-xl font-semibold">Sheet music and audio</h2>
            <p className="mt-1 text-xs text-ink/50 dark:text-white/50">Files are stored privately and only served to signed-in students whose school has access.</p>
            <div className="mt-4">
              <AssetManager
                lessonId={l.id}
                tempo={l.recommendedTempo}
                sheets={l.sheetMusic.map((s) => ({ id: s.id, format: s.format, title: s.title, sizeBytes: s.sizeBytes, inline: !!s.inlineData }))}
                audio={l.referenceAudio.map((a) => ({ id: a.id, title: a.title }))}
              />
            </div>
          </section>
          <section className="card p-5">
            <h2 className="font-serif text-xl font-semibold">Delete lesson</h2>
            {inUse ? (
              <p className="mt-2 text-sm text-ink/60 dark:text-white/60">Students have practiced this lesson, so it can&apos;t be deleted. Create a revised edition instead.</p>
            ) : (
              <form action={deleteLesson} className="mt-2">
                <input type="hidden" name="id" value={l.id} />
                <p className="text-sm text-ink/60 dark:text-white/60">Removes the lesson and its files. Later lessons are renumbered.</p>
                <button className="mt-3 rounded-full border border-red-300 px-4 py-2 text-sm text-red-700 hover:bg-red-50 dark:hover:bg-red-950">Delete lesson</button>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
