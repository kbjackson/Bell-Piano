import { z } from "zod";
import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { assertManagesStudent, requireTeacher } from "@/lib/teaching";
import { validateRecordingUpload, extensionFor } from "@/lib/progress";
import { putObject } from "@/lib/storage";
import { createId } from "@/lib/id";
import { audit } from "@/lib/audit";

const fields = z.object({
  recordingId: z.string().min(1),
  body: z.string().trim().min(1, "Write some feedback").max(5000),
  decision: z.enum(["approve", "more", "comment"]),
});

/** Teacher feedback on a recording: written text plus optional recorded audio comment. */
export async function POST(req: Request) {
  try {
    const ctx = await apiContext();
    requireTeacher(ctx);
    const form = await req.formData();
    const input = fields.parse({ recordingId: form.get("recordingId"), body: form.get("body"), decision: form.get("decision") });
    const rec = await db.practiceRecording.findUnique({ where: { id: input.recordingId }, include: { student: true } });
    if (!rec || rec.deletedAt || rec.tenantId !== ctx.tenant.id) throw new HttpError(404, "Not found");
    await assertManagesStudent(ctx, rec.studentProfileId);

    let audioKey: string | null = null;
    let audioMimeType: string | null = null;
    const audio = form.get("audio");
    if (audio instanceof Blob && audio.size > 0) {
      const err = validateRecordingUpload(audio.type, audio.size);
      if (err) throw new HttpError(400, err);
      audioMimeType = audio.type;
      audioKey = `tenants/${ctx.tenant.id}/feedback/${rec.studentProfileId}/${createId()}.${extensionFor(audio.type)}`;
      await putObject(audioKey, Buffer.from(await audio.arrayBuffer()), audio.type.split(";")[0]);
    }

    const fb = await db.teacherFeedback.create({
      data: { tenantId: ctx.tenant.id, teacherUserId: ctx.user.id, recordingId: rec.id, body: input.body, audioKey, audioMimeType, requestMorePractice: input.decision === "more" },
    });
    await db.practiceRecording.update({ where: { id: rec.id }, data: { status: "REVIEWED" } });
    const where = { studentProfileId_lessonId: { studentProfileId: rec.studentProfileId, lessonId: rec.lessonId } };
    if (input.decision !== "comment") {
      const status = input.decision === "approve" ? "COMPLETED" : "IN_PROGRESS";
      await db.studentProgress.upsert({
        where,
        update: { status, completedAt: status === "COMPLETED" ? new Date() : null },
        create: { tenantId: ctx.tenant.id, studentProfileId: rec.studentProfileId, lessonId: rec.lessonId, status, completedAt: status === "COMPLETED" ? new Date() : null },
      });
    }
    const notify = [rec.student.userId, ...(await db.guardianRelationship.findMany({ where: { studentProfileId: rec.studentProfileId } })).map((g) => g.guardianUserId)].filter((x): x is string => !!x);
    if (notify.length) await db.notification.createMany({ data: notify.map((userId) => ({ tenantId: ctx.tenant.id, userId, kind: "feedback", title: `${ctx.user.name} left feedback on a recording`, link: "/dashboard" })) });
    await audit({ action: "recording.review", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "recording", targetId: rec.id, metadata: { decision: input.decision, audio: !!audioKey } });
    return Response.json({ id: fb.id }, { status: 201 });
  } catch (e) {
    if (e instanceof z.ZodError) return Response.json({ error: e.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    return apiError(e);
  }
}
