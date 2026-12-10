import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/context";
import { LessonStudio } from "@/components/lesson/LessonStudio";

export const metadata = { title: "Lesson preview" };

/** Curators see a lesson exactly as students will, including draft editions. Practice is disabled. */
export default async function LessonPreview({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const ctx = await requireContext();
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    include: { instruction: true, sheetMusic: { orderBy: { sortOrder: "asc" } }, referenceAudio: { orderBy: { createdAt: "asc" } }, edition: { include: { playbook: true, lessons: { select: { id: true, number: true }, orderBy: { number: "asc" } } } } },
  });
  if (!lesson) notFound();
  const { edition } = lesson;
  const idx = edition.lessons.findIndex((x) => x.id === lesson.id);
  return (
    <div className="-mx-4 -mt-4 sm:-mx-6">
      <div className="mx-4 mb-2 flex flex-wrap items-center gap-3 rounded-xl bg-gold-soft/60 p-3 text-sm dark:bg-white/5 sm:mx-6">
        <strong>Preview</strong>
        <span className="flex-1">{edition.playbook.title} · {edition.version} ({edition.status.toLowerCase()}). Recording and progress are turned off here.</span>
        {edition.lessons[idx - 1] && <Link className="underline" href={`/curriculum/lessons/${edition.lessons[idx - 1].id}/preview`}>← Previous</Link>}
        {edition.lessons[idx + 1] && <Link className="underline" href={`/curriculum/lessons/${edition.lessons[idx + 1].id}/preview`}>Next →</Link>}
        <Link className="btn-ghost px-3 py-1" href={`/curriculum/lessons/${lesson.id}`}>Back to editor</Link>
      </div>
      <LessonStudio
        preview
        canPractice={false}
        studentName={ctx.user.name}
        playbook={{ slug: edition.playbook.slug, title: edition.playbook.title, levelLabel: edition.playbook.levelLabel }}
        lesson={{
          id: lesson.id,
          number: lesson.number,
          title: lesson.title,
          objective: lesson.objective,
          description: lesson.description,
          tempo: lesson.recommendedTempo,
          instruction: lesson.instruction,
          sheets: lesson.sheetMusic.map((s) => ({ id: s.id, format: s.format, title: s.title })),
          referenceAudio: lesson.referenceAudio.map((a) => ({ id: a.id, title: a.title })),
        }}
        total={edition.lessons.length}
        completedCount={0}
        initial={{ status: "NOT_STARTED", notes: "", practiceSeconds: 0 }}
        recordings={[]}
        feedback={[]}
        prevNumber={null}
        nextNumber={null}
        allowPrint={edition.allowPrint}
        copyright={edition.copyrightNotice}
      />
    </div>
  );
}
