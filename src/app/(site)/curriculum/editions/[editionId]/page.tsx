import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Flash } from "@/components/Flash";
import { StatusBadge } from "@/components/curriculum/StatusBadge";
import { EditionButtons } from "@/components/curriculum/EditionButtons";
import { LessonOrderList } from "@/components/curriculum/LessonOrderList";
import { updateEdition, addLesson } from "../../actions";

export default async function EditionEditor({ params, searchParams }: { params: Promise<{ editionId: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ editionId }, sp] = await Promise.all([params, searchParams]);
  const e = await db.playbookEdition.findUnique({
    where: { id: editionId },
    include: {
      playbook: true,
      lessons: { orderBy: { number: "asc" }, include: { _count: { select: { sheetMusic: true, referenceAudio: true, progress: true } } } },
    },
  });
  if (!e) notFound();
  const practiced = e.lessons.some((l) => l._count.progress > 0);

  return (
    <div className="space-y-8">
      <div>
        <Link href={`/curriculum/${e.playbookId}`} className="text-sm text-ink/60 hover:underline dark:text-white/60">← {e.playbook.title}</Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-4xl font-semibold">{e.version}</h1>
          <StatusBadge status={e.status} current={e.isCurrent} />
          <EditionButtons id={e.id} status={e.status} current={e.isCurrent} lessons={e.lessons.length} returnTo={`/curriculum/editions/${e.id}`} />
        </div>
      </div>
      <Flash sp={sp} />
      {e.status === "PUBLISHED" && (
        <p className="rounded-xl bg-gold-soft/50 p-3 text-sm dark:bg-white/5">
          This edition is live. Changes show to students straight away.{practiced && " Students have already practiced it, so for bigger changes create a revised edition from the playbook page."}
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-semibold">Lessons</h2>
          <p className="text-sm text-ink/60 dark:text-white/60">Drag lessons (or use the arrows) to change the order, then save. Lessons are renumbered and each one unlocks after the one before it.</p>
          {e.lessons.length === 0 ? (
            <p className="card p-6 text-sm text-ink/60 dark:text-white/60">No lessons yet. Add the first one below.</p>
          ) : (
            <LessonOrderList
              key={e.lessons.map((l) => l.id).sort().join()}
              editionId={e.id}
              lessons={e.lessons.map((l) => ({ id: l.id, number: l.number, title: l.title, objective: l.objective, assets: l._count.sheetMusic + l._count.referenceAudio }))}
            />
          )}
          <form action={addLesson} className="card grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <input type="hidden" name="editionId" value={e.id} />
            <label><span className="label">New lesson title</span><input name="title" required minLength={2} maxLength={120} className="input mt-1" /></label>
            <label><span className="label">Objective (optional)</span><input name="objective" maxLength={200} className="input mt-1" /></label>
            <button className="btn-primary">Add lesson</button>
          </form>
        </section>

        <section className="card h-fit p-5">
          <h2 className="font-serif text-xl font-semibold">Edition settings</h2>
          <form action={updateEdition} className="mt-4 space-y-4 text-sm">
            <input type="hidden" name="id" value={e.id} />
            <label className="block"><span className="label">Edition name</span><input name="version" defaultValue={e.version} required className="input mt-1" /></label>
            <label className="block"><span className="label">Copyright notice</span><textarea name="copyrightNotice" defaultValue={e.copyrightNotice} rows={3} required className="input mt-1" /></label>
            <label className="flex items-center gap-2"><input type="checkbox" name="sequentialUnlock" defaultChecked={e.sequentialUnlock} /> Unlock lessons in order</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="allowPrint" defaultChecked={e.allowPrint} /> Allow printing sheet music</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="allowDownload" defaultChecked={e.allowDownload} /> Allow downloading sheet music</label>
            <button className="btn-primary">Save settings</button>
          </form>
        </section>
      </div>
    </div>
  );
}
