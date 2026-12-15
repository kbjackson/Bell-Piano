import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { putObject, deleteObject } from "@/lib/storage";
import { createId } from "@/lib/id";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { AVATAR_EXT, MAX_AVATAR_BYTES, sniffAvatar } from "@/lib/profile";

/** Upload or replace the signed-in user's profile photo (JPEG, PNG or WebP, up to 2 MB). */
export async function POST(req: Request) {
  try {
    const ctx = await apiContext();
    if (!rateLimit(`avatar:${ctx.user.id}`, 10, 10 * 60 * 1000)) throw new HttpError(429, "Too many uploads. Try again in a few minutes.");
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) throw new HttpError(400, "Choose a photo");
    if (file.size > MAX_AVATAR_BYTES) throw new HttpError(400, "Photos must be 2 MB or smaller");
    const buf = Buffer.from(await file.arrayBuffer());
    const mime = sniffAvatar(buf);
    if (!mime) throw new HttpError(400, "Use a JPEG, PNG or WebP photo");
    const key = `avatars/${ctx.user.id}/${createId()}.${AVATAR_EXT[mime]}`;
    await putObject(key, buf, mime);
    const before = await db.user.findUniqueOrThrow({ where: { id: ctx.user.id }, select: { avatarKey: true } });
    const now = new Date();
    await db.user.update({ where: { id: ctx.user.id }, data: { avatarKey: key, avatarMimeType: mime, avatarUpdatedAt: now } });
    if (before.avatarKey) await deleteObject(before.avatarKey).catch(() => {});
    await audit({ action: "profile.avatar_upload", actorUserId: ctx.user.id, metadata: { size: buf.length, mime } });
    revalidatePath("/", "layout");
    return Response.json({ url: `/api/avatar/${ctx.user.id}?v=${now.getTime()}` }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}

/** Remove the profile photo (initials are shown instead). */
export async function DELETE() {
  try {
    const ctx = await apiContext();
    const before = await db.user.findUniqueOrThrow({ where: { id: ctx.user.id }, select: { avatarKey: true } });
    await db.user.update({ where: { id: ctx.user.id }, data: { avatarKey: null, avatarMimeType: null, avatarUpdatedAt: null } });
    if (before.avatarKey) await deleteObject(before.avatarKey).catch(() => {});
    await audit({ action: "profile.avatar_remove", actorUserId: ctx.user.id });
    revalidatePath("/", "layout");
    return Response.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
