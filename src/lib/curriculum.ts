import type { LessonStatus } from "@prisma/client";
import { db } from "./db";
import { HttpError } from "./errors";

export const STATUS_LABEL: Record<LessonStatus, string> = {
  NOT_STARTED: "Not Started",
  IN_PROGRESS: "In Progress",
  PRACTICED: "Practiced",
  SUBMITTED_FOR_REVIEW: "Submitted for Review",
  TEACHER_REVIEW_REQUIRED: "Teacher Review Required",
  COMPLETED: "Completed",
  MASTERED: "Mastered",
};

export const DONE_STATUSES: LessonStatus[] = ["COMPLETED", "MASTERED"];

/** Playbooks the tenant may open: entitled + a published current edition. */
export async function entitledPlaybooks(tenantId: string) {
  const now = new Date();
  return db.playbook.findMany({
    where: {
      entitlements: { some: { tenantId, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } },
      editions: { some: { isCurrent: true, status: "PUBLISHED" } },
    },
    orderBy: [{ level: "asc" }, { sortOrder: "asc" }],
    include: {
      editions: { where: { isCurrent: true, status: "PUBLISHED" }, include: { lessons: { orderBy: { number: "asc" }, select: { id: true, number: true, title: true, objective: true, prerequisiteLessonId: true } } } },
    },
  });
}

export async function loadPlaybookForTenant(tenantId: string, slug: string) {
  const pb = (await entitledPlaybooks(tenantId)).find((p) => p.slug === slug);
  if (!pb) throw new HttpError(404, "Playbook not found");
  const edition = pb.editions[0];
  return { playbook: pb, edition };
}

/** Throws unless the lesson belongs to a playbook the tenant is entitled to. */
export async function assertLessonAccess(tenantId: string, lessonId: string) {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    include: { edition: { include: { playbook: { include: { entitlements: { where: { tenantId } } } } } } },
  });
  if (!lesson || lesson.edition.status !== "PUBLISHED" || lesson.edition.playbook.entitlements.length === 0) {
    throw new HttpError(404, "Lesson not found");
  }
  return lesson;
}

/**
 * Sequential unlocking: a lesson is unlocked if it has no prerequisite or the
 * prerequisite has been practiced or better.
 */
export function isUnlocked(
  lesson: { prerequisiteLessonId: string | null },
  statusByLesson: Map<string, LessonStatus>,
  sequential: boolean,
) {
  if (!sequential || !lesson.prerequisiteLessonId) return true;
  const s = statusByLesson.get(lesson.prerequisiteLessonId);
  return !!s && s !== "NOT_STARTED" && s !== "IN_PROGRESS";
}

export function completionPct(statuses: LessonStatus[], total: number) {
  if (!total) return 0;
  return Math.round((statuses.filter((s) => DONE_STATUSES.includes(s)).length / total) * 100);
}
