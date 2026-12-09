"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireContext, HttpError } from "@/lib/context";
import { can } from "@/lib/roles";
import { audit } from "@/lib/audit";

/** Teacher leaves feedback on a submitted recording, optionally approving or requesting more practice. */
export async function reviewRecording(formData: FormData) {
  const ctx = await requireContext();
  if (!can(ctx.roles, "recording.review", ctx.user.isSuperAdmin)) throw new HttpError(403, "Forbidden");
  const input = z.object({ recordingId: z.string(), body: z.string().trim().min(1).max(5000), decision: z.enum(["approve", "more", "comment"]) }).parse(Object.fromEntries(formData));
  const rec = await db.practiceRecording.findUnique({ where: { id: input.recordingId }, include: { student: true } });
  if (!rec || rec.tenantId !== ctx.tenant.id) throw new HttpError(404, "Not found");

  await db.teacherFeedback.create({ data: { tenantId: ctx.tenant.id, teacherUserId: ctx.user.id, recordingId: rec.id, body: input.body, requestMorePractice: input.decision === "more" } });
  await db.practiceRecording.update({ where: { id: rec.id }, data: { status: "REVIEWED" } });
  const status = input.decision === "approve" ? "COMPLETED" : input.decision === "more" ? "IN_PROGRESS" : undefined;
  if (status) {
    await db.studentProgress.update({
      where: { studentProfileId_lessonId: { studentProfileId: rec.studentProfileId, lessonId: rec.lessonId } },
      data: { status, completedAt: status === "COMPLETED" ? new Date() : null },
    });
  }
  if (rec.student.userId) {
    await db.notification.create({ data: { tenantId: ctx.tenant.id, userId: rec.student.userId, kind: "feedback", title: `${ctx.user.name} left feedback on your recording`, link: "/dashboard" } });
  }
  await audit({ action: "recording.review", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "recording", targetId: rec.id, metadata: { decision: input.decision } });
  revalidatePath("/dashboard");
}

export async function approveLesson(formData: FormData) {
  const ctx = await requireContext();
  if (!can(ctx.roles, "recording.review", ctx.user.isSuperAdmin)) throw new HttpError(403, "Forbidden");
  const id = z.string().parse(formData.get("progressId"));
  const p = await db.studentProgress.findUnique({ where: { id } });
  if (!p || p.tenantId !== ctx.tenant.id) throw new HttpError(404, "Not found");
  await db.studentProgress.update({ where: { id }, data: { status: "COMPLETED", completedAt: new Date() } });
  await audit({ action: "lesson.approve", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "progress", targetId: id });
  revalidatePath("/dashboard");
}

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
