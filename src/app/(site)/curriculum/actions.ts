"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireContext, HttpError } from "@/lib/context";
import { requireCurator, cloneEdition, deleteStoredIfUnused, applyLessonOrder } from "@/lib/curriculum-admin";
import { slugify, lines, normaliseVideoUrl } from "@/lib/uploads";
import { audit } from "@/lib/audit";

async function curator() {
  const ctx = await requireContext();
  requireCurator(ctx);
  return ctx;
}
const fail = (path: string, msg: string) => redirect(`${path}?error=${encodeURIComponent(msg)}`);

export async function createPlaybook(formData: FormData) {
  const ctx = await curator();
  const p = z.object({ title: z.string().trim().min(2).max(120), level: z.coerce.number().int().min(1).max(10), levelLabel: z.string().trim().max(80).optional(), description: z.string().max(1000).optional() }).safeParse(Object.fromEntries(formData));
  if (!p.success) fail("/curriculum", p.error.issues[0].message);
  let slug = slugify(p.data!.title);
  if (await db.playbook.findUnique({ where: { slug } })) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
  const year = new Date().getFullYear();
  const pb = await db.playbook.create({
    data: {
      slug,
      title: p.data!.title,
      level: p.data!.level,
      levelLabel: p.data!.levelLabel || `Level ${p.data!.level}`,
      description: p.data!.description || null,
      author: "Susan Staples Bell",
      editions: { create: { version: "1st Edition", status: "DRAFT", isCurrent: true, copyrightNotice: `© ${year} Susan Staples Bell Music Company. All rights reserved.` } },
    },
  });
  await audit({ action: "curriculum.playbook_create", actorUserId: ctx.user.id, targetType: "playbook", targetId: pb.id });
  redirect(`/curriculum/${pb.id}`);
}

export async function updatePlaybook(formData: FormData) {
  const ctx = await curator();
  const id = String(formData.get("id"));
  const p = z.object({
    title: z.string().trim().min(2).max(120),
    subtitle: z.string().max(160).optional(),
    description: z.string().max(1000).optional(),
    level: z.coerce.number().int().min(1).max(10),
    levelLabel: z.string().trim().min(1).max(80),
    author: z.string().trim().min(1).max(120),
    publisher: z.string().trim().min(1).max(120),
    coverColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    sortOrder: z.coerce.number().int().min(0).max(1000),
  }).safeParse(Object.fromEntries(formData));
  if (!p.success) fail(`/curriculum/${id}`, p.error.issues[0].message);
  await db.playbook.update({ where: { id }, data: { ...p.data!, subtitle: p.data!.subtitle || null, description: p.data!.description || null } });
  await audit({ action: "curriculum.playbook_update", actorUserId: ctx.user.id, targetType: "playbook", targetId: id });
  revalidatePath(`/curriculum/${id}`);
}

export async function createEdition(formData: FormData) {
  const ctx = await curator();
  const playbookId = String(formData.get("playbookId"));
  const version = z.string().trim().min(1).max(60).safeParse(formData.get("version"));
  if (!version.success) fail(`/curriculum/${playbookId}`, "Name the new edition");
  if (await db.playbookEdition.findUnique({ where: { playbookId_version: { playbookId, version: version.data! } } })) fail(`/curriculum/${playbookId}`, "An edition with that name already exists");
  const from = String(formData.get("fromEditionId") ?? "");
  const ed = from
    ? await cloneEdition(from, version.data!)
    : await db.playbookEdition.create({ data: { playbookId, version: version.data!, status: "DRAFT", copyrightNotice: `© ${new Date().getFullYear()} Susan Staples Bell Music Company. All rights reserved.` } });
  await audit({ action: "curriculum.edition_create", actorUserId: ctx.user.id, targetType: "edition", targetId: ed.id, metadata: { from } });
  redirect(`/curriculum/editions/${ed.id}`);
}

export async function setEditionState(formData: FormData) {
  const ctx = await curator();
  const { editionId, op } = z.object({ editionId: z.string(), op: z.enum(["publish", "unpublish", "archive", "makeCurrent"]) }).parse(Object.fromEntries(formData));
  const ed = await db.playbookEdition.findUniqueOrThrow({ where: { id: editionId }, include: { _count: { select: { lessons: true } } } });
  const back = String(formData.get("returnTo") ?? `/curriculum/${ed.playbookId}`);
  if (op === "publish" && ed._count.lessons === 0) fail(back, "Add at least one lesson before publishing");
  if (op === "makeCurrent") {
    await db.$transaction([
      db.playbookEdition.updateMany({ where: { playbookId: ed.playbookId }, data: { isCurrent: false } }),
      db.playbookEdition.update({ where: { id: ed.id }, data: { isCurrent: true } }),
    ]);
  } else {
    const status = op === "publish" ? "PUBLISHED" : op === "archive" ? "ARCHIVED" : "DRAFT";
    await db.playbookEdition.update({ where: { id: ed.id }, data: { status, publishedAt: status === "PUBLISHED" ? new Date() : ed.publishedAt } });
  }
  await audit({ action: `curriculum.edition_${op}`, actorUserId: ctx.user.id, targetType: "edition", targetId: ed.id });
  revalidatePath(back);
  redirect(back);
}

export async function updateEdition(formData: FormData) {
  const ctx = await curator();
  const id = String(formData.get("id"));
  const p = z.object({ version: z.string().trim().min(1).max(60), copyrightNotice: z.string().trim().min(1).max(500) }).safeParse(Object.fromEntries(formData));
  if (!p.success) fail(`/curriculum/editions/${id}`, p.error.issues[0].message);
  await db.playbookEdition.update({
    where: { id },
    data: { ...p.data!, allowPrint: formData.get("allowPrint") === "on", allowDownload: formData.get("allowDownload") === "on", sequentialUnlock: formData.get("sequentialUnlock") === "on" },
  });
  await audit({ action: "curriculum.edition_update", actorUserId: ctx.user.id, targetType: "edition", targetId: id });
  revalidatePath(`/curriculum/editions/${id}`);
}

export async function addLesson(formData: FormData) {
  const ctx = await curator();
  const editionId = String(formData.get("editionId"));
  const p = z.object({ title: z.string().trim().min(2).max(120), objective: z.string().trim().max(200).optional() }).safeParse(Object.fromEntries(formData));
  if (!p.success) fail(`/curriculum/editions/${editionId}`, p.error.issues[0].message);
  const last = await db.lesson.findFirst({ where: { editionId }, orderBy: { number: "desc" } });
  let slug = slugify(p.data!.title);
  if (await db.lesson.findUnique({ where: { editionId_slug: { editionId, slug } } })) slug = `${slug}-${(last?.number ?? 0) + 1}`;
  const l = await db.lesson.create({
    data: { editionId, number: (last?.number ?? 0) + 1, slug, title: p.data!.title, objective: p.data!.objective || "", description: "", prerequisiteLessonId: last?.id ?? null, instruction: { create: { objectives: [], skills: [], practiceTechniques: [], commonMistakes: [] } } },
  });
  await audit({ action: "curriculum.lesson_create", actorUserId: ctx.user.id, targetType: "lesson", targetId: l.id });
  redirect(`/curriculum/lessons/${l.id}`);
}

export async function deleteLesson(formData: FormData) {
  const ctx = await curator();
  const id = String(formData.get("id"));
  const l = await db.lesson.findUniqueOrThrow({ where: { id }, include: { sheetMusic: true, referenceAudio: true, _count: { select: { progress: true, recordings: true } } } });
  if (l._count.progress + l._count.recordings > 0) fail(`/curriculum/editions/${l.editionId}`, "Students have practiced this lesson. Create a revised edition instead of deleting it.");
  await db.lesson.delete({ where: { id } });
  for (const a of [...l.sheetMusic, ...l.referenceAudio]) await deleteStoredIfUnused(a.storageKey);
  const rest = await db.lesson.findMany({ where: { editionId: l.editionId }, orderBy: { number: "asc" } });
  await applyLessonOrder(rest.map((r) => r.id));
  await audit({ action: "curriculum.lesson_delete", actorUserId: ctx.user.id, targetType: "lesson", targetId: id });
  redirect(`/curriculum/editions/${l.editionId}`);
}

export async function updateLesson(formData: FormData) {
  const ctx = await curator();
  const id = String(formData.get("id"));
  const here = `/curriculum/lessons/${id}`;
  const p = z.object({
    title: z.string().trim().min(2).max(120),
    slug: z.string().trim().regex(/^[a-z0-9-]{1,60}$/, "Slug: lowercase letters, numbers and dashes"),
    objective: z.string().trim().max(200),
    description: z.string().trim().max(2000),
    recommendedTempo: z.union([z.literal(""), z.coerce.number().int().min(20).max(300)]),
    tempoNote: z.string().max(300),
    fingering: z.string().max(500),
    repetitions: z.string().max(300),
    completionCriteria: z.string().max(500),
    videoUrl: z.string().max(500),
  }).safeParse(Object.fromEntries(formData));
  if (!p.success) fail(here, p.error.issues[0].message);
  const d = p.data!;
  const videoUrl = d.videoUrl.trim() ? normaliseVideoUrl(d.videoUrl) : null;
  if (d.videoUrl.trim() && !videoUrl) fail(here, "Video must be a YouTube or Vimeo link");
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id } });
  const clash = await db.lesson.findUnique({ where: { editionId_slug: { editionId: lesson.editionId, slug: d.slug } } });
  if (clash && clash.id !== id) fail(here, "Another lesson in this edition uses that slug");
  const instr = {
    objectives: lines(formData.get("objectives")),
    skills: lines(formData.get("skills")),
    practiceTechniques: lines(formData.get("practiceTechniques")),
    commonMistakes: lines(formData.get("commonMistakes")),
    tempoNote: d.tempoNote || null,
    fingering: d.fingering || null,
    repetitions: d.repetitions || null,
    completionCriteria: d.completionCriteria || null,
    videoUrl,
  };
  await db.lesson.update({
    where: { id },
    data: {
      title: d.title, slug: d.slug, objective: d.objective, description: d.description,
      recommendedTempo: d.recommendedTempo === "" ? null : d.recommendedTempo,
      instruction: { upsert: { create: instr, update: instr } },
    },
  });
  await audit({ action: "curriculum.lesson_update", actorUserId: ctx.user.id, targetType: "lesson", targetId: id });
  redirect(`${here}?ok=${encodeURIComponent("Lesson saved.")}`);
}

export async function grantEntitlement(formData: FormData) {
  const ctx = await requireContext();
  if (!ctx.user.isSuperAdmin) throw new HttpError(403, "Platform admins only");
  const { playbookId, tenantId, op } = z.object({ playbookId: z.string(), tenantId: z.string(), op: z.enum(["grant", "revoke"]) }).parse(Object.fromEntries(formData));
  if (op === "grant") await db.contentEntitlement.upsert({ where: { tenantId_playbookId: { tenantId, playbookId } }, update: {}, create: { tenantId, playbookId, source: "grant" } });
  else await db.contentEntitlement.deleteMany({ where: { tenantId, playbookId } });
  await audit({ action: `curriculum.entitlement_${op}`, tenantId, actorUserId: ctx.user.id, targetType: "playbook", targetId: playbookId });
  revalidatePath(`/curriculum/${playbookId}`);
}
