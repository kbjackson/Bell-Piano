import { PrismaClient, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { foundationsLessons, libraryPlaybooks } from "./data/foundations";
import { toMusicXml } from "../src/lib/musicxml";
import { addFoundationsPieces } from "./sheet-music";

const db = new PrismaClient();
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "BellPiano!2026";
const PUBLISHER = "Susan Staples Bell Music Company";

async function main() {
  const year = new Date().getFullYear();

  // ---- Curriculum ----
  for (const [i, p] of libraryPlaybooks.entries()) {
    const pb = await db.playbook.upsert({
      where: { slug: p.slug },
      update: { title: p.title, description: p.description, levelLabel: p.levelLabel, coverColor: p.coverColor },
      create: { ...p, sortOrder: i, author: "Susan Staples Bell", publisher: PUBLISHER, subtitle: "Demonstration edition" },
    });
    const isFoundations = p.slug === "foundations";
    const edition = await db.playbookEdition.upsert({
      where: { playbookId_version: { playbookId: pb.id, version: "Demo Edition" } },
      update: {},
      create: {
        playbookId: pb.id,
        version: "Demo Edition",
        status: isFoundations ? "PUBLISHED" : "DRAFT",
        isCurrent: true,
        publishedAt: isFoundations ? new Date() : null,
        copyrightNotice: `© ${year} ${PUBLISHER}. All rights reserved. Demonstration content.`,
      },
    });
    if (!isFoundations) continue;

    let prevId: string | null = null;
    for (const l of foundationsLessons) {
      const lesson: { id: string } = await db.lesson.upsert({
        where: { editionId_number: { editionId: edition.id, number: l.number } },
        update: { title: l.title, objective: l.objective, description: l.description, recommendedTempo: l.tempo, prerequisiteLessonId: prevId },
        create: {
          editionId: edition.id,
          number: l.number,
          slug: l.slug,
          title: l.title,
          objective: l.objective,
          description: l.description,
          recommendedTempo: l.tempo,
          prerequisiteLessonId: prevId,
        },
      });
      const instr = { ...l.instruction, tempoNote: `Recommended tempo: ♩ = ${l.tempo}. Start slower if needed.` };
      await db.lessonInstruction.upsert({ where: { lessonId: lesson.id }, update: instr, create: { lessonId: lesson.id, ...instr } });
      // Only replace seeded (inline) sheets; files uploaded in the curriculum editor have a storageKey and stay.
      await db.sheetMusicAsset.deleteMany({ where: { lessonId: lesson.id, storageKey: null } });
      await db.sheetMusicAsset.create({
        data: { lessonId: lesson.id, format: "MUSICXML", title: l.exercise.title, inlineData: toMusicXml(l.exercise) },
      });
      prevId = lesson.id;
    }
    await addFoundationsPieces(db, edition.id);
  }
  const foundations = await db.playbook.findUniqueOrThrow({ where: { slug: "foundations" } });

  // ---- Optional production admin (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD) ----
  const publisherTenant = await db.tenant.upsert({ where: { slug: "ssb-music" }, update: {}, create: { slug: "ssb-music", name: PUBLISHER, kind: "SCHOOL" } });
  await db.contentEntitlement.upsert({ where: { tenantId_playbookId: { tenantId: publisherTenant.id, playbookId: foundations.id } }, update: {}, create: { tenantId: publisherTenant.id, playbookId: foundations.id, source: "grant" } });
  if (process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_PASSWORD) {
    const email = process.env.SEED_ADMIN_EMAIL.toLowerCase();
    const admin = await db.user.upsert({
      where: { email },
      update: {},
      create: { email, name: process.env.SEED_ADMIN_NAME ?? "Platform Admin", isSuperAdmin: true, passwordHash: await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD, 12) },
    });
    for (const role of ["SCHOOL_ADMIN", "CONTENT_MANAGER"] as const) {
      await db.tenantMembership.upsert({ where: { tenantId_userId_role: { tenantId: publisherTenant.id, userId: admin.id, role } }, update: {}, create: { tenantId: publisherTenant.id, userId: admin.id, role } });
    }
    console.log(`Admin account ready: ${email}`);
  }

  if (process.env.SEED_DEMO_USERS === "false") {
    console.log("Seeded curriculum only (SEED_DEMO_USERS=false).");
    return;
  }

  // ---- Demo tenants and users ----
  const hash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const user = (email: string, name: string, isSuperAdmin = false) =>
    db.user.upsert({ where: { email }, update: {}, create: { email, name, passwordHash: hash, isSuperAdmin } });
  const tenant = (slug: string, name: string, kind: "INDIVIDUAL" | "FAMILY" | "TEACHER" | "STUDIO" | "SCHOOL") =>
    db.tenant.upsert({ where: { slug }, update: {}, create: { slug, name, kind } });
  const member = (tenantId: string, userId: string, role: Role) =>
    db.tenantMembership.upsert({ where: { tenantId_userId_role: { tenantId, userId, role } }, update: {}, create: { tenantId, userId, role } });
  const entitle = (tenantId: string) =>
    db.contentEntitlement.upsert({ where: { tenantId_playbookId: { tenantId, playbookId: foundations.id } }, update: {}, create: { tenantId, playbookId: foundations.id, source: "grant" } });

  const publisher = await tenant("ssb-music", PUBLISHER, "SCHOOL");
  const superAdmin = await user("admin@bellpiano.test", "Platform Admin", true);
  const curator = await user("curriculum@bellpiano.test", "Curriculum Manager");
  await member(publisher.id, superAdmin.id, "SCHOOL_ADMIN");
  await member(publisher.id, curator.id, "CONTENT_MANAGER");
  await entitle(publisher.id);

  const studio = await tenant("harmony-studio", "Harmony Piano Studio", "STUDIO");
  await entitle(studio.id);
  const studioAdmin = await user("studio@bellpiano.test", "Morgan Lee");
  const teacher = await user("teacher@bellpiano.test", "Jordan Rivera");
  const student = await user("student@bellpiano.test", "Ava Thompson");
  const parent = await user("parent@bellpiano.test", "Casey Thompson");
  await member(studio.id, studioAdmin.id, "SCHOOL_ADMIN");
  await member(studio.id, teacher.id, "TEACHER");
  await member(studio.id, student.id, "STUDENT");
  await member(studio.id, parent.id, "GUARDIAN");
  const tp = await db.teacherProfile.upsert({ where: { tenantId_userId: { tenantId: studio.id, userId: teacher.id } }, update: {}, create: { tenantId: studio.id, userId: teacher.id } });
  const sp = await db.studentProfile.upsert({
    where: { tenantId_userId: { tenantId: studio.id, userId: student.id } },
    update: {},
    create: { tenantId: studio.id, userId: student.id, displayName: "Ava Thompson", isMinor: true, guardianConsent: new Date() },
  });
  await db.teacherStudentAssignment.upsert({ where: { teacherProfileId_studentProfileId: { teacherProfileId: tp.id, studentProfileId: sp.id } }, update: {}, create: { tenantId: studio.id, teacherProfileId: tp.id, studentProfileId: sp.id } });
  await db.guardianRelationship.upsert({ where: { guardianUserId_studentProfileId: { guardianUserId: parent.id, studentProfileId: sp.id } }, update: {}, create: { tenantId: studio.id, guardianUserId: parent.id, studentProfileId: sp.id, consentGivenAt: new Date() } });
  if (!(await db.lessonAssignment.findFirst({ where: { studentProfileId: sp.id } }))) {
    await db.lessonAssignment.create({ data: { tenantId: studio.id, studentProfileId: sp.id, assignedById: teacher.id, playbookId: foundations.id, goal: "Complete lessons 1–5 this month", dueAt: new Date(Date.now() + 21 * 864e5) } });
  }
  await db.subscription.upsert({ where: { externalSubscriptionId: "demo-studio" }, update: {}, create: { tenantId: studio.id, tierId: (await db.planTier.findUniqueOrThrow({ where: { code: "STUDIO" } })).id, status: "TRIALING", seatLimit: 50, externalSubscriptionId: "demo-studio", trialEndsAt: new Date(Date.now() + 14 * 864e5) } });

  const soloTenant = await tenant("sam-solo", "Sam Carter", "INDIVIDUAL");
  await entitle(soloTenant.id);
  const solo = await user("solo@bellpiano.test", "Sam Carter");
  await member(soloTenant.id, solo.id, "STUDENT");
  await db.studentProfile.upsert({ where: { tenantId_userId: { tenantId: soloTenant.id, userId: solo.id } }, update: {}, create: { tenantId: soloTenant.id, userId: solo.id, displayName: "Sam Carter" } });

  console.log(`Seeded. Demo accounts use password: ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
