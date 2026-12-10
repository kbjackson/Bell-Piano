import { createId } from "@/lib/id";
import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { assertLessonAccess } from "@/lib/curriculum";
import { requireStudent } from "@/lib/access";
import { advance, recordingKey, validateRecordingUpload } from "@/lib/progress";
import { putObject } from "@/lib/storage";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const ctx = await apiContext();
    const spId = requireStudent(ctx);
    if (!rateLimit(`upload:${ctx.user.id}`, 30, 60 * 60 * 1000)) throw new HttpError(429, "Too many uploads, please wait a little.");
    const form = await req.formData();
    const file = form.get("file");
    const lessonId = String(form.get("lessonId") ?? "");
    const durationSec = Math.max(0, Math.round(Number(form.get("durationSec") ?? 0)));
    if (!(file instanceof Blob)) throw new HttpError(400, "Missing file");
    const err = validateRecordingUpload(file.type, file.size);
    if (err) throw new HttpError(400, err);
    await assertLessonAccess(ctx.tenant.id, lessonId);
    const profile = await db.studentProfile.findUniqueOrThrow({ where: { id: spId } });
    if (profile.isMinor && !profile.guardianConsent) throw new HttpError(403, "A parent or guardian needs to give consent before recordings can be saved.");

    // Tenant storage quota
    const tenant = await db.tenant.findUniqueOrThrow({ where: { id: ctx.tenant.id } });
    const used = await db.practiceRecording.aggregate({ where: { tenantId: ctx.tenant.id, deletedAt: null }, _sum: { sizeBytes: true } });
    if ((used._sum.sizeBytes ?? 0) + file.size > tenant.storageLimitMb * 1024 * 1024) throw new HttpError(413, "Your studio has reached its storage limit.");

    const id = createId();
    const key = recordingKey(ctx.tenant.id, spId, lessonId, id, file.type);
    await putObject(key, Buffer.from(await file.arrayBuffer()), file.type.split(";")[0]);
    const rec = await db.practiceRecording.create({
      data: { id, tenantId: ctx.tenant.id, studentProfileId: spId, lessonId, storageKey: key, mimeType: file.type, sizeBytes: file.size, durationSec },
    });
    const where = { studentProfileId_lessonId: { studentProfileId: spId, lessonId } };
    const prog = await db.studentProgress.findUnique({ where });
    await db.studentProgress.upsert({
      where,
      update: { status: advance(prog?.status, "PRACTICED") },
      create: { tenantId: ctx.tenant.id, studentProfileId: spId, lessonId, status: "PRACTICED", startedAt: new Date() },
    });
    await audit({ action: "recording.create", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "recording", targetId: rec.id });
    return Response.json({ id: rec.id, createdAt: rec.createdAt, durationSec: rec.durationSec, status: rec.status }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}
