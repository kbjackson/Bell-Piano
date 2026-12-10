import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { assertLessonAccess } from "@/lib/curriculum";
import { readObject } from "@/lib/storage";
import { can } from "@/lib/roles";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ctx = await apiContext();
    const a = await db.referenceAudio.findUnique({ where: { id } });
    if (!a) throw new HttpError(404, "Not found");
    // Curators may preview draft editions; everyone else needs a published, entitled lesson.
    if (!can(ctx.roles, "curriculum.manage", ctx.user.isSuperAdmin)) await assertLessonAccess(ctx.tenant.id, a.lessonId);
    const obj = await readObject(a.storageKey);
    if ("url" in obj) return Response.redirect(obj.url, 302);
    return new Response(new Uint8Array(obj.data), { headers: { "Content-Type": a.mimeType, "Cache-Control": "private, no-store" } });
  } catch (e) {
    return apiError(e);
  }
}
