import { z } from "zod";
import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { requireStudent } from "@/lib/access";
import { advance } from "@/lib/progress";
import { deleteObject } from "@/lib/storage";
import { audit } from "@/lib/audit";

async function ownRecording(id: string) {
  const ctx = await apiContext();
  const spId = requireStudent(ctx);
  const rec = await db.practiceRecording.findUnique({ where: { id } });
  if (!rec || rec.deletedAt || rec.tenantId !== ctx.tenant.id || rec.studentProfileId !== spId) throw new HttpError(404, "Not found");
  return { ctx, rec, spId };
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { action } = z.object({ action: z.literal("submit") }).parse(await req.json());
    const { ctx, rec, spId } = await ownRecording(id);
    if (action === "submit") {
      await db.practiceRecording.update({ where: { id }, data: { status: "SUBMITTED", submittedAt: new Date() } });
      const where = { studentProfileId_lessonId: { studentProfileId: spId, lessonId: rec.lessonId } };
      const prog = await db.studentProgress.findUnique({ where });
      await db.studentProgress.upsert({
        where,
        update: { status: advance(prog?.status, "SUBMITTED_FOR_REVIEW") },
        create: { tenantId: ctx.tenant.id, studentProfileId: spId, lessonId: rec.lessonId, status: "SUBMITTED_FOR_REVIEW" },
      });
      // Notify the student's teachers
      const teachers = await db.teacherStudentAssignment.findMany({ where: { studentProfileId: spId, tenantId: ctx.tenant.id }, include: { teacher: true } });
      if (teachers.length) {
        await db.notification.createMany({
          data: teachers.map((t) => ({ tenantId: ctx.tenant.id, userId: t.teacher.userId, kind: "recording.submitted", title: `${ctx.user.name} submitted a recording`, link: "/dashboard" })),
        });
      }
      await audit({ action: "recording.submit", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "recording", targetId: id });
    }
    return Response.json({ ok: true, status: "SUBMITTED" });
  } catch (e) {
    if (e instanceof z.ZodError) return Response.json({ error: "Invalid request" }, { status: 400 });
    return apiError(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { ctx, rec } = await ownRecording(id);
    await db.practiceRecording.update({ where: { id }, data: { deletedAt: new Date() } });
    await deleteObject(rec.storageKey);
    await audit({ action: "recording.delete", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "recording", targetId: id });
    return Response.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
