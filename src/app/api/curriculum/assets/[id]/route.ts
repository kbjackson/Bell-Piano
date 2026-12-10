import { z } from "zod";
import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { requireCurator, deleteStoredIfUnused } from "@/lib/curriculum-admin";
import { audit } from "@/lib/audit";

/** Delete a sheet asset or reference audio (?type=sheet|audio). */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ctx = await apiContext();
    requireCurator(ctx);
    const type = new URL(req.url).searchParams.get("type");
    if (type === "audio") {
      const a = await db.referenceAudio.findUnique({ where: { id } });
      if (!a) throw new HttpError(404, "Not found");
      await db.referenceAudio.delete({ where: { id } });
      await deleteStoredIfUnused(a.storageKey);
    } else {
      const a = await db.sheetMusicAsset.findUnique({ where: { id } });
      if (!a) throw new HttpError(404, "Not found");
      await db.sheetMusicAsset.delete({ where: { id } });
      await deleteStoredIfUnused(a.storageKey);
    }
    await audit({ action: "curriculum.asset_delete", actorUserId: ctx.user.id, targetType: type ?? "sheet", targetId: id });
    return Response.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}

/** Move a sheet asset up or down within its lesson. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ctx = await apiContext();
    requireCurator(ctx);
    const { dir } = z.object({ dir: z.enum(["up", "down"]) }).parse(await req.json());
    const a = await db.sheetMusicAsset.findUnique({ where: { id } });
    if (!a) throw new HttpError(404, "Not found");
    const list = await db.sheetMusicAsset.findMany({ where: { lessonId: a.lessonId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
    const i = list.findIndex((x) => x.id === id);
    const j = dir === "up" ? i - 1 : i + 1;
    if (j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
    await db.$transaction(list.map((x, k) => db.sheetMusicAsset.update({ where: { id: x.id }, data: { sortOrder: k } })));
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof z.ZodError) return Response.json({ error: "Invalid request" }, { status: 400 });
    return apiError(e);
  }
}
