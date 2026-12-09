import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { assertCanViewStudent } from "@/lib/access";
import { readObject } from "@/lib/storage";

/** Authenticated playback. Never public: checks tenant + relationship on every request. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ctx = await apiContext();
    const rec = await db.practiceRecording.findUnique({ where: { id } });
    if (!rec || rec.deletedAt || rec.tenantId !== ctx.tenant.id) throw new HttpError(404, "Not found");
    await assertCanViewStudent(ctx, rec.studentProfileId);
    const obj = await readObject(rec.storageKey);
    if ("url" in obj) return Response.redirect(obj.url, 302);

    const total = obj.data.length;
    const headers: Record<string, string> = {
      "Content-Type": rec.mimeType.split(";")[0],
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
    };
    const range = req.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      const start = range[1] ? Number(range[1]) : 0;
      const end = range[2] ? Math.min(Number(range[2]), total - 1) : total - 1;
      return new Response(new Uint8Array(obj.data.subarray(start, end + 1)), {
        status: 206,
        headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${total}`, "Content-Length": String(end - start + 1) },
      });
    }
    return new Response(new Uint8Array(obj.data), { headers: { ...headers, "Content-Length": String(total) } });
  } catch (e) {
    return apiError(e);
  }
}
