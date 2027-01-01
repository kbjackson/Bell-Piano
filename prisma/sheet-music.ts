/**
 * Adds the Foundations repertoire (prisma/data/foundations-pieces.ts) to an
 * existing database without touching anything else: the piece becomes page 1 of
 * its lesson, and sheets already on the lesson follow it. Safe to run again.
 *
 *   npx tsx prisma/sheet-music.ts
 */
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import { foundationsLessons } from "./data/foundations";
import { foundationsPieces } from "./data/foundations-pieces";
import { toMusicXml } from "../src/lib/musicxml";

export async function addFoundationsPieces(db: PrismaClient, editionId: string) {
  let added = 0;
  const missing: string[] = [];
  for (const piece of foundationsPieces) {
    const demo = foundationsLessons.find((l) => l.number === piece.lesson)!;
    // Match by slug: lessons can be reordered in the curriculum editor.
    const lesson = await db.lesson.findUnique({
      where: { editionId_slug: { editionId, slug: demo.slug } },
      include: { sheetMusic: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
    });
    if (!lesson) {
      missing.push(demo.title);
      continue;
    }
    const inlineData = toMusicXml(piece, piece.credit);
    await db.$transaction(async (tx) => {
      // The demo "C Major Scale" drill shares its title with the Hanon piece, so match on the credit too.
      const marker = `<creator type="composer">${piece.credit}</creator>`;
      const existing = lesson.sheetMusic.find((s) => !s.storageKey && s.title === piece.title && s.inlineData?.includes(marker));
      if (existing) {
        await tx.sheetMusicAsset.update({ where: { id: existing.id }, data: { inlineData } });
      } else {
        for (const [i, s] of lesson.sheetMusic.entries()) await tx.sheetMusicAsset.update({ where: { id: s.id }, data: { sortOrder: i + 1 } });
        await tx.sheetMusicAsset.create({ data: { lessonId: lesson.id, format: "MUSICXML", title: piece.title, inlineData, sortOrder: 0 } });
        added++;
      }
      // Fingering advice follows the piece, unless someone has already edited it.
      if (piece.fingering)
        await tx.lessonInstruction.updateMany({ where: { lessonId: lesson.id, fingering: demo.instruction.fingering }, data: { fingering: piece.fingering } });
    });
  }
  return { added, missing };
}

async function main() {
  const db = new PrismaClient();
  try {
    const editions = await db.playbookEdition.findMany({ where: { playbook: { slug: "foundations" }, isCurrent: true } });
    if (!editions.length) throw new Error("No current Foundations edition found. Run the seed first.");
    for (const e of editions) {
      const { added, missing } = await addFoundationsPieces(db, e.id);
      console.log(`${e.version}: ${added} pieces added, ${foundationsPieces.length - added - missing.length} already there.`);
      if (missing.length) console.warn(`No matching lesson for: ${missing.join(", ")}`);
    }
  } finally {
    await db.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
