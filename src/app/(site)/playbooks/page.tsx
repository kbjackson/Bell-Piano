import Link from "next/link";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { entitledPlaybooks, completionPct } from "@/lib/curriculum";
import { libraryPlaybooks } from "../../../../prisma/data/foundations";

export const metadata = { title: "My Playbooks" };

export default async function Playbooks() {
  const ctx = await requireContext();
  const books = await entitledPlaybooks(ctx.tenant.id);
  const progress = ctx.studentProfileId
    ? await db.studentProgress.findMany({ where: { tenantId: ctx.tenant.id, studentProfileId: ctx.studentProfileId } })
    : [];
  const owned = new Set(books.map((b) => b.slug));

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <p className="label">My Playbooks</p>
      <h1 className="mt-2 font-serif text-4xl font-semibold">Your library</h1>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {books.map((b) => {
          const lessons = b.editions[0].lessons;
          const pct = completionPct(progress.filter((p) => lessons.some((l) => l.id === p.lessonId)).map((p) => p.status), lessons.length);
          return (
            <Link key={b.id} href={`/playbooks/${b.slug}`} className="card overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex aspect-[3/4] flex-col justify-between p-5 text-white" style={{ background: b.coverColor }}>
                <span className="text-xs uppercase tracking-[0.2em] text-gold-soft">{b.levelLabel}</span>
                <span className="font-serif text-3xl font-semibold leading-tight">{b.title}</span>
              </div>
              <div className="p-4">
                <p className="text-sm text-ink/70 dark:text-gray-300">{b.description}</p>
                <div className="mt-3 h-2 rounded-full bg-ink/10 dark:bg-white/10"><div className="h-2 rounded-full bg-gold" style={{ width: `${pct}%` }} /></div>
                <p className="mt-1 text-xs text-ink/60 dark:text-gray-400">{pct}% complete · {lessons.length} lessons</p>
              </div>
            </Link>
          );
        })}
        {libraryPlaybooks.filter((p) => !owned.has(p.slug)).map((p) => (
          <div key={p.slug} className="card overflow-hidden opacity-70">
            <div className="flex aspect-[3/4] flex-col justify-between p-5 text-white" style={{ background: p.coverColor }}>
              <span className="text-xs uppercase tracking-[0.2em] text-gold-soft">{p.levelLabel}</span>
              <span className="font-serif text-3xl font-semibold leading-tight">{p.title}</span>
            </div>
            <div className="p-4 text-sm"><p className="text-ink/70 dark:text-gray-300">{p.description}</p><p className="mt-2 text-xs text-gold">Coming soon</p></div>
          </div>
        ))}
      </div>
    </div>
  );
}
