import Link from "next/link";
import { PlaybookCover } from "@/components/PlaybookCover";
import { db } from "@/lib/db";
import { Flash } from "@/components/Flash";
import { StatusBadge } from "@/components/curriculum/StatusBadge";
import { createPlaybook } from "./actions";

export default async function CurriculumHome({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const books = await db.playbook.findMany({
    orderBy: [{ level: "asc" }, { sortOrder: "asc" }, { title: "asc" }],
    include: { editions: { orderBy: { createdAt: "asc" }, include: { _count: { select: { lessons: true } } } }, _count: { select: { entitlements: true } } },
  });
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-4xl font-semibold">Playbooks</h1>
        <p className="mt-1 text-sm text-ink/60 dark:text-white/60">Create playbooks, edit lessons, upload sheet music and reference audio, and publish editions.</p>
      </div>
      <Flash sp={sp} />
      <div className="grid gap-4 md:grid-cols-2">
        {books.map((b) => (
          <Link key={b.id} href={`/curriculum/${b.id}`} className="card flex gap-4 p-5 transition hover:shadow-md">
            <span className="w-14 shrink-0 overflow-hidden rounded-md"><PlaybookCover slug={b.slug} title={b.title} coverColor={b.coverColor} size="thumb" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs uppercase tracking-wide text-ink/50 dark:text-white/50">{b.levelLabel}</span>
              <span className="block font-serif text-xl font-semibold">{b.title}</span>
              <span className="mt-2 flex flex-wrap gap-2 text-xs">
                {b.editions.map((e) => (
                  <span key={e.id} className="inline-flex items-center gap-1">
                    {e.version} · {e._count.lessons} lessons <StatusBadge status={e.status} current={e.isCurrent} />
                  </span>
                ))}
              </span>
              <span className="mt-1 block text-xs text-ink/50 dark:text-white/50">{b._count.entitlements} school{b._count.entitlements === 1 ? "" : "s"} entitled</span>
            </span>
          </Link>
        ))}
      </div>

      <section className="card max-w-2xl p-6">
        <h2 className="font-serif text-2xl font-semibold">New playbook</h2>
        <p className="mt-1 text-sm text-ink/60 dark:text-white/60">Starts with an empty draft 1st Edition. Students see nothing until you publish it.</p>
        <form action={createPlaybook} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2"><span className="label">Title</span><input name="title" required minLength={2} maxLength={120} className="input mt-1" placeholder="Bell Piano Discovery" /></label>
          <label><span className="label">Level number</span><input name="level" type="number" min={1} max={10} defaultValue={1} className="input mt-1" /></label>
          <label><span className="label">Level label</span><input name="levelLabel" maxLength={80} className="input mt-1" placeholder="Level 2 · Discovery" /></label>
          <label className="sm:col-span-2"><span className="label">Description</span><textarea name="description" maxLength={1000} rows={3} className="input mt-1" /></label>
          <div className="sm:col-span-2"><button className="btn-primary">Create playbook</button></div>
        </form>
      </section>
    </div>
  );
}
