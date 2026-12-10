"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { requireContext, HttpError } from "@/lib/context";
import { assertManagesStudent, requireTeacher, teacherProfileId } from "@/lib/teaching";
import { createInvitation } from "@/lib/invitations";
import { audit } from "@/lib/audit";

const back = (path: string, params: Record<string, string>) => redirect(`${path}?${new URLSearchParams(params)}`);

export async function inviteAction(formData: FormData) {
  const ctx = await requireContext();
  const returnTo = String(formData.get("returnTo") ?? "/teach/students");
  const input = z
    .object({
      email: z.string().email("Enter a valid email"),
      role: z.enum(["STUDENT", "GUARDIAN", "TEACHER", "SCHOOL_ADMIN"]),
      name: z.string().max(80).optional(),
      studentProfileId: z.string().optional(),
      isMinor: z.string().optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!input.success) back(returnTo, { error: input.error!.issues[0].message });
  let result;
  try {
    result = await createInvitation(ctx, { ...input.data!, role: input.data!.role as Role, studentProfileId: input.data!.studentProfileId || undefined, isMinor: input.data!.isMinor === "on" });
  } catch (e) {
    back(returnTo, { error: e instanceof HttpError ? e.message : "Could not create invitation" });
  }
  back(returnTo, result!.emailed ? { ok: `Invitation emailed to ${input.data!.email}.` } : { ok: `Invitation created. Copy this link and send it to ${input.data!.email}:`, link: result!.url });
}

export async function revokeInvitation(formData: FormData) {
  const ctx = await requireContext();
  requireTeacher(ctx);
  const id = z.string().parse(formData.get("id"));
  const inv = await db.invitation.findUnique({ where: { id } });
  if (!inv || inv.tenantId !== ctx.tenant.id) throw new HttpError(404, "Not found");
  await db.invitation.update({ where: { id }, data: { revokedAt: new Date() } });
  await audit({ action: "invitation.revoke", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "invitation", targetId: id });
  revalidatePath("/teach/students");
}

export async function createClass(formData: FormData) {
  const ctx = await requireContext();
  requireTeacher(ctx);
  const { name, description } = z.object({ name: z.string().trim().min(1).max(80), description: z.string().max(300).optional() }).parse(Object.fromEntries(formData));
  const c = await db.classGroup.create({ data: { tenantId: ctx.tenant.id, name, description: description || null, teacherProfileId: await teacherProfileId(ctx) } });
  await audit({ action: "class.create", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "class", targetId: c.id });
  redirect(`/teach/classes/${c.id}`);
}

async function ownClass(classId: string) {
  const ctx = await requireContext();
  requireTeacher(ctx);
  const c = await db.classGroup.findUnique({ where: { id: classId } });
  if (!c || c.tenantId !== ctx.tenant.id) throw new HttpError(404, "Not found");
  const isAdmin = ctx.user.isSuperAdmin || ctx.roles.includes("SCHOOL_ADMIN");
  if (!isAdmin && c.teacherProfileId !== (await teacherProfileId(ctx))) throw new HttpError(403, "Forbidden");
  return { ctx, c };
}

export async function addClassMember(formData: FormData) {
  const { ctx, c } = await ownClass(String(formData.get("classId")));
  const sp = await assertManagesStudent(ctx, String(formData.get("studentProfileId")));
  await db.classMembership.upsert({ where: { classGroupId_studentProfileId: { classGroupId: c.id, studentProfileId: sp.id } }, update: {}, create: { classGroupId: c.id, studentProfileId: sp.id } });
  revalidatePath(`/teach/classes/${c.id}`);
}

export async function removeClassMember(formData: FormData) {
  const { c } = await ownClass(String(formData.get("classId")));
  await db.classMembership.deleteMany({ where: { classGroupId: c.id, studentProfileId: String(formData.get("studentProfileId")) } });
  revalidatePath(`/teach/classes/${c.id}`);
}

export async function deleteClass(formData: FormData) {
  const { ctx, c } = await ownClass(String(formData.get("classId")));
  await db.classGroup.delete({ where: { id: c.id } });
  await audit({ action: "class.delete", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "class", targetId: c.id });
  redirect("/teach/classes");
}

export async function createAssignment(formData: FormData) {
  const ctx = await requireContext();
  requireTeacher(ctx);
  const returnTo = String(formData.get("returnTo") ?? "/teach/assignments");
  const input = z
    .object({
      target: z.string().regex(/^(student|class):.+$/, "Choose a student or class"),
      content: z.string().regex(/^(playbook|lesson):.+$/, "Choose a playbook or lesson"),
      goal: z.string().max(300).optional(),
      dueAt: z.string().optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!input.success) back(returnTo, { error: input.error!.issues[0].message });
  const [tKind, tId] = input.data!.target.split(":");
  const [cKind, cId] = input.data!.content.split(":");
  if (tKind === "student") await assertManagesStudent(ctx, tId);
  else await ownClass(tId);
  if (cKind === "playbook") {
    if (!(await db.contentEntitlement.findFirst({ where: { tenantId: ctx.tenant.id, playbookId: cId } }))) throw new HttpError(404, "Playbook not available");
  } else {
    const l = await db.lesson.findUnique({ where: { id: cId }, include: { edition: true } });
    if (!l || !(await db.contentEntitlement.findFirst({ where: { tenantId: ctx.tenant.id, playbookId: l.edition.playbookId } }))) throw new HttpError(404, "Lesson not available");
  }
  const a = await db.lessonAssignment.create({
    data: {
      tenantId: ctx.tenant.id,
      assignedById: ctx.user.id,
      studentProfileId: tKind === "student" ? tId : null,
      classGroupId: tKind === "class" ? tId : null,
      playbookId: cKind === "playbook" ? cId : null,
      lessonId: cKind === "lesson" ? cId : null,
      goal: input.data!.goal || null,
      dueAt: input.data!.dueAt ? new Date(input.data!.dueAt + "T23:59:00") : null,
    },
  });
  // Notify students
  const students = tKind === "student"
    ? await db.studentProfile.findMany({ where: { id: tId } })
    : await db.studentProfile.findMany({ where: { classes: { some: { classGroupId: tId } } } });
  const ids = students.map((s) => s.userId).filter((x): x is string => !!x);
  if (ids.length) await db.notification.createMany({ data: ids.map((userId) => ({ tenantId: ctx.tenant.id, userId, kind: "assignment", title: `New assignment from ${ctx.user.name}`, body: a.goal, link: "/dashboard" })) });
  await audit({ action: "assignment.create", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "assignment", targetId: a.id });
  back(returnTo, { ok: "Assignment created." });
}

export async function deleteAssignment(formData: FormData) {
  const ctx = await requireContext();
  requireTeacher(ctx);
  const id = String(formData.get("id"));
  const a = await db.lessonAssignment.findUnique({ where: { id } });
  if (!a || a.tenantId !== ctx.tenant.id) throw new HttpError(404, "Not found");
  await db.lessonAssignment.delete({ where: { id } });
  revalidatePath("/teach", "layout");
}

export async function updateStudent(formData: FormData) {
  const ctx = await requireContext();
  const sp = await assertManagesStudent(ctx, String(formData.get("studentProfileId")));
  const input = z.object({ displayName: z.string().trim().min(1).max(80), practiceGoalMin: z.coerce.number().int().min(5).max(240), skillLevel: z.coerce.number().int().min(1).max(4) }).parse(Object.fromEntries(formData));
  const isMinor = formData.get("isMinor") === "on";
  const consentOffline = formData.get("consentOffline") === "on";
  await db.studentProfile.update({
    where: { id: sp.id },
    data: { ...input, isMinor, guardianConsent: isMinor ? (consentOffline ? sp.guardianConsent ?? new Date() : sp.guardianConsent) : sp.guardianConsent },
  });
  await audit({ action: "student.update", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "student", targetId: sp.id, metadata: { isMinor, consentOffline } });
  revalidatePath(`/teach/students/${sp.id}`);
}

export async function approveProgress(formData: FormData) {
  const ctx = await requireContext();
  const id = String(formData.get("progressId"));
  const p = await db.studentProgress.findUnique({ where: { id } });
  if (!p || p.tenantId !== ctx.tenant.id) throw new HttpError(404, "Not found");
  await assertManagesStudent(ctx, p.studentProfileId);
  const status = formData.get("mastered") === "1" ? "MASTERED" : "COMPLETED";
  await db.studentProgress.update({ where: { id }, data: { status, completedAt: new Date() } });
  await audit({ action: "lesson.approve", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "progress", targetId: id, metadata: { status } });
  revalidatePath("/teach", "layout");
}

export async function assignTeacher(formData: FormData) {
  const ctx = await requireContext();
  if (!(ctx.user.isSuperAdmin || ctx.roles.includes("SCHOOL_ADMIN"))) throw new HttpError(403, "Admins only");
  const sp = await assertManagesStudent(ctx, String(formData.get("studentProfileId")));
  const tp = await db.teacherProfile.findUnique({ where: { id: String(formData.get("teacherProfileId")) } });
  if (!tp || tp.tenantId !== ctx.tenant.id) throw new HttpError(404, "Teacher not found");
  await db.teacherStudentAssignment.upsert({ where: { teacherProfileId_studentProfileId: { teacherProfileId: tp.id, studentProfileId: sp.id } }, update: {}, create: { tenantId: ctx.tenant.id, teacherProfileId: tp.id, studentProfileId: sp.id } });
  revalidatePath(`/teach/students/${sp.id}`);
}

