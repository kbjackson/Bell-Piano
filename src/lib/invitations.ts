import type { Role } from "@prisma/client";
import { db } from "./db";
import { HttpError } from "./errors";
import { newToken, hashToken } from "./tokens";
import { appUrl, sendMail } from "./mailer";
import { audit } from "./audit";
import type { Ctx } from "./context";
import { invitableRoles, seatsRemaining, assertManagesStudent } from "./teaching";
import { ROLE_LABEL } from "./roles";

export const INVITE_TTL_DAYS = 14;

export async function createInvitation(ctx: Ctx, input: { email: string; role: Role; name?: string; studentProfileId?: string; isMinor?: boolean }) {
  // A student may invite their own parent or guardian (e.g. from their profile).
  const selfGuardian = input.role === "GUARDIAN" && !!ctx.studentProfileId && input.studentProfileId === ctx.studentProfileId;
  if (!selfGuardian && !invitableRoles(ctx).includes(input.role)) throw new HttpError(403, "You can't invite that role");
  const email = input.email.toLowerCase().trim();
  if (selfGuardian && email === ctx.user.email.toLowerCase()) throw new HttpError(400, "Enter your parent or guardian's email, not your own.");
  if (input.role === "GUARDIAN" && !selfGuardian) {
    if (!input.studentProfileId) throw new HttpError(400, "Choose the student this guardian is for");
    await assertManagesStudent(ctx, input.studentProfileId);
  }
  if (input.role === "STUDENT") {
    const left = await seatsRemaining(ctx.tenant.id);
    if (left !== null && left <= 0) throw new HttpError(409, "Your plan has no student seats left.");
  }
  const existing = await db.tenantMembership.findFirst({ where: { tenantId: ctx.tenant.id, role: input.role, user: { email } } });
  if (existing && input.role !== "GUARDIAN") throw new HttpError(409, "That person already has this role here.");

  const { token, hash } = newToken();
  const inv = await db.invitation.create({
    data: {
      tenantId: ctx.tenant.id,
      email,
      role: input.role,
      name: input.name?.trim() || null,
      studentProfileId: input.studentProfileId ?? null,
      isMinor: input.role === "STUDENT" && !!input.isMinor,
      invitedById: ctx.user.id,
      tokenHash: hash,
      expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 864e5),
    },
  });
  const url = appUrl(`/invite/${token}`);
  const studio = ctx.tenant.brandName ?? ctx.tenant.name;
  const emailed = await sendMail(
    email,
    `${ctx.user.name} invited you to Bell Piano Academy`,
    `Hello${input.name ? ` ${input.name}` : ""},\n\n${ctx.user.name} has invited you to join ${studio} on Bell Piano Academy as a ${ROLE_LABEL[input.role]}.\n\nAccept your invitation: ${url}\n\nThis link expires in ${INVITE_TTL_DAYS} days.\n\n— Bell Piano Academy, Susan Staples Bell Music Company`,
  );
  await audit({ action: "invitation.create", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "invitation", targetId: inv.id, metadata: { role: input.role, emailed, isMinor: !!input.isMinor } });
  return { invitation: inv, url, emailed };
}

export async function findInvitation(token: string) {
  const inv = await db.invitation.findUnique({ where: { tokenHash: hashToken(token) }, include: { tenant: true, invitedBy: { select: { name: true } }, student: true } });
  if (!inv || inv.revokedAt || inv.acceptedAt || inv.expiresAt < new Date()) return null;
  return inv;
}

/** Attach the invitation's role to a user account. Idempotent per role. */
export async function acceptInvitation(token: string, userId: string) {
  const inv = await findInvitation(token);
  if (!inv) throw new HttpError(410, "This invitation is no longer valid.");
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.email !== inv.email) throw new HttpError(403, "This invitation was sent to a different email address.");

  await db.$transaction(async (tx) => {
    await tx.tenantMembership.upsert({
      where: { tenantId_userId_role: { tenantId: inv.tenantId, userId, role: inv.role } },
      update: {},
      create: { tenantId: inv.tenantId, userId, role: inv.role },
    });
    if (inv.role === "STUDENT") {
      const sp = await tx.studentProfile.upsert({
        where: { tenantId_userId: { tenantId: inv.tenantId, userId } },
        update: {},
        create: { tenantId: inv.tenantId, userId, displayName: inv.name ?? user.name, isMinor: inv.isMinor },
      });
      const tp = await tx.teacherProfile.findUnique({ where: { tenantId_userId: { tenantId: inv.tenantId, userId: inv.invitedById } } });
      if (tp) {
        await tx.teacherStudentAssignment.upsert({
          where: { teacherProfileId_studentProfileId: { teacherProfileId: tp.id, studentProfileId: sp.id } },
          update: {},
          create: { tenantId: inv.tenantId, teacherProfileId: tp.id, studentProfileId: sp.id },
        });
      }
    }
    if (inv.role === "TEACHER") {
      await tx.teacherProfile.upsert({ where: { tenantId_userId: { tenantId: inv.tenantId, userId } }, update: {}, create: { tenantId: inv.tenantId, userId } });
    }
    if (inv.role === "GUARDIAN" && inv.studentProfileId) {
      await tx.guardianRelationship.upsert({
        where: { guardianUserId_studentProfileId: { guardianUserId: userId, studentProfileId: inv.studentProfileId } },
        update: {},
        create: { tenantId: inv.tenantId, guardianUserId: userId, studentProfileId: inv.studentProfileId },
      });
    }
    await tx.invitation.update({ where: { id: inv.id }, data: { acceptedAt: new Date() } });
    await tx.user.update({ where: { id: userId }, data: { lastTenantId: inv.tenantId } });
  });
  await audit({ action: "invitation.accept", tenantId: inv.tenantId, actorUserId: userId, targetType: "invitation", targetId: inv.id });
  return inv;
}
