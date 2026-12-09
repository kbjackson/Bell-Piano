import { z } from "zod";
import { db } from "@/lib/db";
import { apiContext, apiError } from "@/lib/context";
import { assertLessonAccess } from "@/lib/curriculum";
import { requireStudent } from "@/lib/access";
import { advance, completionStatus } from "@/lib/progress";
import { audit } from "@/lib/audit";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open"), lessonId: z.string() }),
  z.object({ action: z.literal("notes"), lessonId: z.string(), notes: z.string().max(10000) }),
  z.object({ action: z.literal("time"), lessonId: z.string(), seconds: z.number().int().min(1).max(600) }),
  z.object({ action: z.literal("complete"), lessonId: z.string() }),
  z.object({ action: z.literal("uncomplete"), lessonId: z.string() }),
]);

export async function POST(req: Request) {
  try {
    const ctx = await apiContext();
    const spId = requireStudent(ctx);
    const input = body.parse(await req.json());
    await assertLessonAccess(ctx.tenant.id, input.lessonId);
    const where = { studentProfileId_lessonId: { studentProfileId: spId, lessonId: input.lessonId } };
    const existing = await db.studentProgress.findUnique({ where });
    const base = { tenantId: ctx.tenant.id, studentProfileId: spId, lessonId: input.lessonId };
    const now = new Date();

    let data: Record<string, unknown> = {};
    switch (input.action) {
      case "open":
        data = { status: advance(existing?.status, "IN_PROGRESS"), lastOpenedAt: now, startedAt: existing?.startedAt ?? now };
        await db.user.update({ where: { id: ctx.user.id }, data: { lastLessonId: input.lessonId, lastTenantId: ctx.tenant.id, lastOpenedAt: now } });
        break;
      case "notes":
        data = { notes: input.notes };
        break;
      case "time":
        data = { practiceSeconds: (existing?.practiceSeconds ?? 0) + input.seconds, status: advance(existing?.status, "IN_PROGRESS") };
        await logPracticeTime(ctx.tenant.id, spId, input.lessonId, input.seconds);
        break;
      case "complete":
        data = { status: completionStatus(ctx.tenant.requireTeacherApproval), completedAt: now };
        await audit({ action: "lesson.complete", tenantId: ctx.tenant.id, actorUserId: ctx.user.id, targetType: "lesson", targetId: input.lessonId });
        break;
      case "uncomplete":
        data = { status: "PRACTICED", completedAt: null };
        break;
    }
    const row = await db.studentProgress.upsert({ where, update: data, create: { ...base, ...data } });
    return Response.json({ status: row.status, practiceSeconds: row.practiceSeconds });
  } catch (e) {
    if (e instanceof z.ZodError) return Response.json({ error: "Invalid request" }, { status: 400 });
    return apiError(e);
  }
}

/** One PracticeSession row per student, lesson and calendar day (UTC). */
async function logPracticeTime(tenantId: string, studentProfileId: string, lessonId: string, seconds: number) {
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const s = await db.practiceSession.findFirst({ where: { tenantId, studentProfileId, lessonId, startedAt: { gte: dayStart } } });
  if (s) await db.practiceSession.update({ where: { id: s.id }, data: { durationSec: { increment: seconds }, endedAt: new Date() } });
  else await db.practiceSession.create({ data: { tenantId, studentProfileId, lessonId, durationSec: seconds, endedAt: new Date() } });
}
