import { db } from "./db";
import { HttpError } from "./errors";
import type { Ctx } from "./context";
import { can } from "./roles";
import { deleteObject } from "./storage";

export function requireCurator(ctx: Ctx) {
  if (!can(ctx.roles, "curriculum.manage", ctx.user.isSuperAdmin)) throw new HttpError(403, "Curriculum managers only");
}

/** Rewrite lesson numbers 1..n in the given order and chain prerequisites. */
export async function applyLessonOrder(orderedIds: string[]) {
  await db.$transaction(async (tx) => {
    // two-phase to avoid the (editionId, number) unique constraint
    for (const [i, id] of orderedIds.entries()) await tx.lesson.update({ where: { id }, data: { number: -(i + 1) } });
    for (const [i, id] of orderedIds.entries()) {
      await tx.lesson.update({ where: { id }, data: { number: i + 1, prerequisiteLessonId: i === 0 ? null : orderedIds[i - 1] } });
    }
  });
}

/** Delete a stored object only when no other asset (e.g. in another edition) still points at it. */
export async function deleteStoredIfUnused(key: string | null) {
  if (!key) return;
  const [sheets, audio] = await Promise.all([
    db.sheetMusicAsset.count({ where: { storageKey: key } }),
    db.referenceAudio.count({ where: { storageKey: key } }),
  ]);
  if (sheets + audio === 0) await deleteObject(key);
}

/** Copy an edition (lessons, instructions, assets) into a new DRAFT edition. */
export async function cloneEdition(editionId: string, version: string) {
  const src = await db.playbookEdition.findUniqueOrThrow({
    where: { id: editionId },
    include: { lessons: { orderBy: { number: "asc" }, include: { instruction: true, sheetMusic: true, referenceAudio: true } } },
  });
  return db.$transaction(async (tx) => {
    const ed = await tx.playbookEdition.create({
      data: {
        playbookId: src.playbookId,
        version,
        status: "DRAFT",
        isCurrent: false,
        copyrightNotice: src.copyrightNotice,
        allowPrint: src.allowPrint,
        allowDownload: src.allowDownload,
        sequentialUnlock: src.sequentialUnlock,
      },
    });
    let prev: string | null = null;
    for (const l of src.lessons) {
      const nl: { id: string } = await tx.lesson.create({
        data: { editionId: ed.id, number: l.number, slug: l.slug, title: l.title, objective: l.objective, description: l.description, recommendedTempo: l.recommendedTempo, prerequisiteLessonId: prev },
      });
      if (l.instruction) {
        const { id: _id, lessonId: _l, ...rest } = l.instruction;
        void _id; void _l;
        await tx.lessonInstruction.create({ data: { ...rest, lessonId: nl.id } });
      }
      for (const a of l.sheetMusic) {
        await tx.sheetMusicAsset.create({ data: { lessonId: nl.id, format: a.format, title: a.title, storageKey: a.storageKey, inlineData: a.inlineData, mimeType: a.mimeType, sizeBytes: a.sizeBytes, pageCount: a.pageCount, sortOrder: a.sortOrder } });
      }
      for (const a of l.referenceAudio) {
        await tx.referenceAudio.create({ data: { lessonId: nl.id, title: a.title, storageKey: a.storageKey, mimeType: a.mimeType, durationSec: a.durationSec } });
      }
      prev = nl.id;
    }
    return ed;
  });
}
