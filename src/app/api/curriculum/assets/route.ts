import { db } from "@/lib/db";
import { apiContext, apiError, HttpError } from "@/lib/context";
import { requireCurator } from "@/lib/curriculum-admin";
import { sniffSheetFormat, svgIsSafe, SHEET_MIME, SHEET_EXT, MAX_SHEET_BYTES, MAX_AUDIO_BYTES } from "@/lib/uploads";
import { validateRecordingUpload, extensionFor } from "@/lib/progress";
import { putObject } from "@/lib/storage";
import { createId } from "@/lib/id";
import { audit } from "@/lib/audit";

/** Upload sheet music (PDF/PNG/SVG/MusicXML) or reference audio for a lesson. */
export async function POST(req: Request) {
  try {
    const ctx = await apiContext();
    requireCurator(ctx);
    const form = await req.formData();
    const kind = String(form.get("kind"));
    const lessonId = String(form.get("lessonId") ?? "");
    const title = String(form.get("title") ?? "").trim().slice(0, 120) || null;
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) throw new HttpError(400, "Choose a file");
    const lesson = await db.lesson.findUnique({ where: { id: lessonId }, include: { edition: true } });
    if (!lesson) throw new HttpError(404, "Lesson not found");
    const base = `curriculum/${lesson.edition.playbookId}/${lesson.id}/${createId()}`;

    if (kind === "sheet") {
      if (file.size > MAX_SHEET_BYTES) throw new HttpError(400, "Sheet music files must be 20 MB or smaller");
      const buf = Buffer.from(await file.arrayBuffer());
      const format = sniffSheetFormat(buf);
      if (!format) throw new HttpError(400, "Unsupported file. Upload PDF, PNG, SVG or uncompressed MusicXML (.musicxml/.xml).");
      if (format === "SVG" && !svgIsSafe(buf.toString("utf8"))) throw new HttpError(400, "This SVG contains scripts or external links and can't be used.");
      const key = `${base}.${SHEET_EXT[format]}`;
      await putObject(key, buf, SHEET_MIME[format]);
      const last = await db.sheetMusicAsset.findFirst({ where: { lessonId }, orderBy: { sortOrder: "desc" } });
      const a = await db.sheetMusicAsset.create({ data: { lessonId, format, title, storageKey: key, mimeType: SHEET_MIME[format], sizeBytes: file.size, sortOrder: (last?.sortOrder ?? -1) + 1 } });
      await audit({ action: "curriculum.sheet_upload", actorUserId: ctx.user.id, targetType: "sheet", targetId: a.id, metadata: { format, size: file.size } });
      return Response.json({ id: a.id, format }, { status: 201 });
    }
    if (kind === "audio") {
      const err = validateRecordingUpload(file.type, file.size);
      if (err || file.size > MAX_AUDIO_BYTES) throw new HttpError(400, err ?? "Audio too large");
      const key = `${base}.${extensionFor(file.type)}`;
      await putObject(key, Buffer.from(await file.arrayBuffer()), file.type.split(";")[0]);
      const a = await db.referenceAudio.create({ data: { lessonId, title: title ?? "Reference performance", storageKey: key, mimeType: file.type.split(";")[0] } });
      await audit({ action: "curriculum.audio_upload", actorUserId: ctx.user.id, targetType: "reference_audio", targetId: a.id });
      return Response.json({ id: a.id }, { status: 201 });
    }
    throw new HttpError(400, "Unknown upload type");
  } catch (e) {
    return apiError(e);
  }
}
