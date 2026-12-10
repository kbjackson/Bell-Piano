import { z } from "zod";
import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { requireCurator, applyLessonOrder } from "@/lib/curriculum-admin";
import { validOrder } from "@/lib/uploads";
import { audit } from "@/lib/audit";

/** Save a new lesson order (drag-and-drop). Body: { lessonIds: string[] } */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ctx = await apiContext();
    requireCurator(ctx);
    const { lessonIds } = z.object({ lessonIds: z.array(z.string()).max(500) }).parse(await req.json());
    const existing = await db.lesson.findMany({ where: { editionId: id }, select: { id: true } });
    if (!validOrder(existing.map((l) => l.id), lessonIds)) throw new HttpError(400, "Lesson list doesn't match this edition");
    await applyLessonOrder(lessonIds);
    await audit({ action: "curriculum.lesson_reorder", actorUserId: ctx.user.id, targetType: "edition", targetId: id });
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof z.ZodError) return Response.json({ error: "Invalid request" }, { status: 400 });
    return apiError(e);
  }
}
