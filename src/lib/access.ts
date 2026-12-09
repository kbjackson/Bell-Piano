import { db } from "./db";
import { HttpError, type Ctx } from "./context";

/**
 * May the current user see this student's data (recordings, progress)?
 * Always requires the same tenant; then the student themself, a teacher or
 * admin in the tenant, or a linked guardian.
 */
export async function assertCanViewStudent(ctx: Ctx, studentProfileId: string) {
  const sp = await db.studentProfile.findUnique({ where: { id: studentProfileId }, include: { guardians: true } });
  if (!sp || sp.tenantId !== ctx.tenant.id) throw new HttpError(404, "Not found");
  if (ctx.user.isSuperAdmin) return sp;
  if (sp.id === ctx.studentProfileId) return sp;
  if (ctx.roles.includes("TEACHER") || ctx.roles.includes("SCHOOL_ADMIN")) return sp;
  if (ctx.roles.includes("GUARDIAN") && sp.guardians.some((g) => g.guardianUserId === ctx.user.id)) return sp;
  throw new HttpError(403, "Forbidden");
}

export function requireStudent(ctx: Ctx): string {
  if (!ctx.studentProfileId) throw new HttpError(403, "Only students can do this");
  return ctx.studentProfileId;
}
