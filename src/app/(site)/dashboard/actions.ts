"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireContext, HttpError } from "@/lib/context";
import { can } from "@/lib/roles";
import { audit } from "@/lib/audit";

export async function updateTenantSettings(formData: FormData) {
  const ctx = await requireContext();
  if (!can(ctx.roles, "tenant.manage", ctx.user.isSuperAdmin)) throw new HttpError(403, "Forbidden");
  const requireTeacherApproval = formData.get("requireTeacherApproval") === "on";
  const brandName = String(formData.get("brandName") ?? "").trim().slice(0, 80) || null;
  await db.tenant.update({ where: { id: ctx.tenant.id }, data: { requireTeacherApproval, brandName } });
  await audit({ action: "tenant.settings", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, metadata: { requireTeacherApproval, brandName } });
  revalidatePath("/dashboard");
}

export async function setEditionStatus(formData: FormData) {
  const ctx = await requireContext();
  if (!can(ctx.roles, "curriculum.manage", ctx.user.isSuperAdmin)) throw new HttpError(403, "Forbidden");
  const { editionId, status } = z.object({ editionId: z.string(), status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]) }).parse(Object.fromEntries(formData));
  await db.playbookEdition.update({ where: { id: editionId }, data: { status, publishedAt: status === "PUBLISHED" ? new Date() : undefined } });
  await audit({ action: "curriculum.edition_status", actorUserId: ctx.user.id, targetType: "edition", targetId: editionId, metadata: { status } });
  revalidatePath("/dashboard");
}

/** Guardian gives (COPPA-style) consent for a minor's recordings to be stored. */
export async function giveConsent(formData: FormData) {
  const ctx = await requireContext();
  const studentProfileId = z.string().parse(formData.get("studentProfileId"));
  if (formData.get("agree") !== "on") throw new HttpError(400, "Consent checkbox required");
  const link = await db.guardianRelationship.findUnique({ where: { guardianUserId_studentProfileId: { guardianUserId: ctx.user.id, studentProfileId } } });
  if (!link || link.tenantId !== ctx.tenant.id) throw new HttpError(403, "Forbidden");
  const now = new Date();
  await db.guardianRelationship.update({ where: { id: link.id }, data: { consentGivenAt: now } });
  await db.studentProfile.update({ where: { id: studentProfileId }, data: { guardianConsent: now } });
  await audit({ action: "guardian.consent", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "student", targetId: studentProfileId });
  revalidatePath("/dashboard");
}
