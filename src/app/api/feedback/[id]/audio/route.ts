import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { assertCanViewStudent } from "@/lib/access";
import { readObject } from "@/lib/storage";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ctx = await apiContext();
    const fb = await db.teacherFeedback.findUnique({ where: { id }, include: { recording: true, progress: true } });
    if (!fb || !fb.audioKey || fb.tenantId !== ctx.tenant.id) throw new HttpError(404, "Not found");
    const studentId = fb.recording?.studentProfileId ?? fb.progress?.studentProfileId;
    if (!studentId) throw new HttpError(404, "Not found");
    await assertCanViewStudent(ctx, studentId);
    const obj = await readObject(fb.audioKey);
    if ("url" in obj) return Response.redirect(obj.url, 302);
    return new Response(new Uint8Array(obj.data), { headers: { "Content-Type": (fb.audioMimeType ?? "audio/webm").split(";")[0], "Cache-Control": "private, no-store" } });
  } catch (e) {
    return apiError(e);
  }
}
