import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { assertLessonAccess } from "@/lib/curriculum";
import { readObject } from "@/lib/storage";
import { can } from "@/lib/roles";

const TYPES = { PDF: "application/pdf", SVG: "image/svg+xml", PNG: "image/png", MUSICXML: "application/vnd.recordare.musicxml+xml" } as const;

/**
 * Sheet music is only served to signed-in users whose tenant is entitled to
 * the playbook. Stored assets are handed out via short-lived signed URLs.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ctx = await apiContext();
    const asset = await db.sheetMusicAsset.findUnique({ where: { id } });
    if (!asset) throw new HttpError(404, "Not found");
    const isCurator = can(ctx.roles, "curriculum.manage", ctx.user.isSuperAdmin);
    if (!isCurator) await assertLessonAccess(ctx.tenant.id, asset.lessonId);
    const headers = {
      "Content-Type": TYPES[asset.format],
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      ...(asset.format === "SVG" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } : {}),
    };
    if (asset.inlineData) return new Response(asset.inlineData, { headers });
    if (!asset.storageKey) throw new HttpError(404, "Not found");
    const obj = await readObject(asset.storageKey);
    if ("url" in obj) return Response.redirect(obj.url, 302);
    return new Response(new Uint8Array(obj.data), { headers });
  } catch (e) {
    return apiError(e);
  }
}
