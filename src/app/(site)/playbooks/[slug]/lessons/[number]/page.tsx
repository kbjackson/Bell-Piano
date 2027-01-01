import { notFound, redirect } from "next/navigation";
import type { LessonStatus } from "@prisma/client";
import { requireContext, HttpError } from "@/lib/context";
import { db } from "@/lib/db";
import { loadPlaybookForTenant, isUnlocked, DONE_STATUSES } from "@/lib/curriculum";
import { LessonStudio } from "@/components/lesson/LessonStudio";
import { enablePersonalPractice } from "../../../actions";

export async function generateMetadata({ params }: { params: Promise<{ number: string }> }) {
  return { title: `Lesson ${(await params).number}` };
}

export default async function LessonPage({ params }: { params: Promise<{ slug: string; number: string }> }) {
  const { slug, number } = await params;
  const ctx = await requireContext();
  let data;
  try {
    data = await loadPlaybookForTenant(ctx.tenant.id, slug);
  } catch (e) {
    if (e instanceof HttpError) notFound();
    throw e;
  }
  const { playbook, edition } = data;
  const n = Number(number);
  const idx = edition.lessons.findIndex((l) => l.number === n);
  if (idx < 0) notFound();
  const summary = edition.lessons[idx];

  const spId = ctx.studentProfileId;
  const progress = spId ? await db.studentProgress.findMany({ where: { studentProfileId: spId, lessonId: { in: edition.lessons.map((l) => l.id) } } }) : [];
  const status = new Map<string, LessonStatus>(progress.map((p) => [p.lessonId, p.status]));
  // Staff (teachers, admins, curriculum managers) can open any lesson, even with a practice profile.
  const isStaff = ctx.user.isSuperAdmin || ctx.roles.some((r) => r !== "STUDENT" && r !== "GUARDIAN");
  if (spId && !isStaff && !isUnlocked(summary, status, edition.sequentialUnlock)) redirect(`/playbooks/${slug}?locked=${n}`);

  const lesson = await db.lesson.findUniqueOrThrow({
    where: { id: summary.id },
    include: { instruction: true, sheetMusic: { orderBy: { sortOrder: "asc" } }, referenceAudio: { orderBy: { createdAt: "asc" } } },
  });
  const mine = progress.find((p) => p.lessonId === lesson.id);
  const recordings = spId
    ? await db.practiceRecording.findMany({ where: { studentProfileId: spId, lessonId: lesson.id, deletedAt: null }, orderBy: { createdAt: "desc" } })
    : [];
  const feedback = spId
    ? await db.teacherFeedback.findMany({
        where: { tenantId: ctx.tenant.id, OR: [{ progress: { studentProfileId: spId, lessonId: lesson.id } }, { recording: { studentProfileId: spId, lessonId: lesson.id } }] },
        include: { teacher: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const profile = spId ? await db.studentProfile.findUnique({ where: { id: spId } }) : null;
  const consentNeeded = !!profile?.isMinor && !profile.guardianConsent;
  const prev = edition.lessons[idx - 1];
  const next = edition.lessons[idx + 1];

  return (
    <LessonStudio
      canPractice={!!spId}
      studentName={ctx.user.name}
      playbook={{ slug: playbook.slug, title: playbook.title, levelLabel: playbook.levelLabel }}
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
      completedCount={[...status.values()].filter((s) => DONE_STATUSES.includes(s)).length}
      initial={{ status: mine?.status ?? "NOT_STARTED", notes: mine?.notes ?? "", practiceSeconds: mine?.practiceSeconds ?? 0 }}
      recordings={recordings.map((r) => ({ id: r.id, createdAt: r.createdAt.toISOString(), durationSec: r.durationSec, status: r.status }))}
      feedback={feedback.map((f) => ({ id: f.id, body: f.body, teacher: f.teacher.name, createdAt: f.createdAt.toISOString(), hasAudio: !!f.audioKey }))}
      consentNeeded={consentNeeded}
      prevNumber={prev?.number ?? null}
      nextNumber={next?.number ?? null}
      allowPrint={edition.allowPrint}
      copyright={edition.copyrightNotice}
      enablePractice={
        <form action={enablePersonalPractice} className="mt-3">
          <input type="hidden" name="returnTo" value={`/playbooks/${slug}/lessons/${n}`} />
          <button className="btn-primary">Practice this lesson myself</button>
        </form>
      }
    />
  );
}
