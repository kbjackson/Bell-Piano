import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { readObject } from "@/lib/storage";

/**
 * A user's profile photo. Visible to the user, platform admins, and people who
 * share an account (studio, school or family) with them.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    const ctx = await apiContext();
    const u = await db.user.findUnique({ where: { id: userId }, select: { avatarKey: true, avatarMimeType: true, deletedAt: true } });
    if (!u?.avatarKey || u.deletedAt) throw new HttpError(404, "Not found");
    if (userId !== ctx.user.id && !ctx.user.isSuperAdmin) {
      const shared = await db.tenantMembership.findFirst({ where: { userId, tenantId: { in: ctx.tenants.map((t) => t.id) } }, select: { id: true } });
      if (!shared) throw new HttpError(404, "Not found");
    }
    const obj = await readObject(u.avatarKey);
    if ("url" in obj) return Response.redirect(obj.url, 302);
    return new Response(new Uint8Array(obj.data), {
      headers: { "Content-Type": u.avatarMimeType ?? "application/octet-stream", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" },
    });
  } catch (e) {
    return apiError(e);
  }
}
