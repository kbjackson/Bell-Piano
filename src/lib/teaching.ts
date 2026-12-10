import type { Prisma, Role } from "@prisma/client";
import { db } from "./db";
import { HttpError } from "./errors";
import type { Ctx } from "./context";

export function isTeacherLike(ctx: Ctx) {
  return ctx.user.isSuperAdmin || ctx.roles.includes("TEACHER") || ctx.roles.includes("SCHOOL_ADMIN");
}

export function requireTeacher(ctx: Ctx) {
  if (!isTeacherLike(ctx)) throw new HttpError(403, "Teachers only");
}

export async function teacherProfileId(ctx: Ctx) {
  const tp = await db.teacherProfile.findUnique({ where: { tenantId_userId: { tenantId: ctx.tenant.id, userId: ctx.user.id } } });
  return tp?.id ?? null;
}

/**
 * Which students this user may manage: studio admins see every student in the
 * tenant; teachers see students assigned to them directly or via their classes.
 */
export async function studentScope(ctx: Ctx): Promise<Prisma.StudentProfileWhereInput> {
  requireTeacher(ctx);
  if (ctx.user.isSuperAdmin || ctx.roles.includes("SCHOOL_ADMIN")) return { tenantId: ctx.tenant.id };
  const tp = await teacherProfileId(ctx);
  if (!tp) return { tenantId: ctx.tenant.id, id: "__none__" };
  return {
    tenantId: ctx.tenant.id,
    OR: [{ teachers: { some: { teacherProfileId: tp } } }, { classes: { some: { classGroup: { teacherProfileId: tp } } } }],
  };
}

export async function assertManagesStudent(ctx: Ctx, studentProfileId: string) {
  const sp = await db.studentProfile.findFirst({ where: { AND: [await studentScope(ctx), { id: studentProfileId }] } });
  if (!sp) throw new HttpError(404, "Student not found");
  return sp;
}

/** Which roles a user may invite. */
export function invitableRoles(ctx: Ctx): Role[] {
  if (ctx.user.isSuperAdmin || ctx.roles.includes("SCHOOL_ADMIN")) return ["STUDENT", "GUARDIAN", "TEACHER", "SCHOOL_ADMIN"];
  if (ctx.roles.includes("TEACHER")) return ["STUDENT", "GUARDIAN"];
  return [];
}

/** Seat limit from the tenant's latest subscription (null = unlimited). */
export async function seatsRemaining(tenantId: string): Promise<number | null> {
  const sub = await db.subscription.findFirst({ where: { tenantId, status: { in: ["TRIALING", "ACTIVE", "PAST_DUE"] } }, orderBy: { createdAt: "desc" } });
  if (!sub) return null;
  const [students, pending] = await Promise.all([
    db.studentProfile.count({ where: { tenantId } }),
    db.invitation.count({ where: { tenantId, role: "STUDENT", acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } } }),
  ]);
  return sub.seatLimit - students - pending;
}
