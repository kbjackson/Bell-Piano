import { db } from "./db";
import { HttpError } from "./errors";
import type { Ctx } from "./context";
import { isTeacherLike, assertManagesStudent } from "./teaching";

/**
 * A message thread is about one student. Participants: the student, the
 * teachers/admins who manage them, and linked guardians. Always same tenant.
 */
export async function assertThreadAccess(ctx: Ctx, studentProfileId: string) {
  const sp = await db.studentProfile.findUnique({ where: { id: studentProfileId }, include: { guardians: true } });
  if (!sp || sp.tenantId !== ctx.tenant.id) throw new HttpError(404, "Not found");
  if (sp.id === ctx.studentProfileId) return sp;
  if (sp.guardians.some((g) => g.guardianUserId === ctx.user.id)) return sp;
  if (isTeacherLike(ctx)) {
    await assertManagesStudent(ctx, sp.id);
    return sp;
  }
  throw new HttpError(403, "Forbidden");
}

/** Everyone who should be notified about a new message, except the author. */
export async function threadParticipants(studentProfileId: string, exceptUserId: string) {
  const sp = await db.studentProfile.findUniqueOrThrow({
    where: { id: studentProfileId },
    include: { guardians: true, teachers: { include: { teacher: true } }, classes: { include: { classGroup: { include: { teacher: true } } } } },
  });
  const ids = new Set<string>();
  if (sp.userId) ids.add(sp.userId);
  sp.guardians.forEach((g) => ids.add(g.guardianUserId));
  sp.teachers.forEach((t) => ids.add(t.teacher.userId));
  sp.classes.forEach((c) => c.classGroup.teacher && ids.add(c.classGroup.teacher.userId));
  ids.delete(exceptUserId);
  return [...ids];
}
