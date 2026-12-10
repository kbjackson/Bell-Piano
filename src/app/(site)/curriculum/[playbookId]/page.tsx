import Link from "next/link";
import { PlaybookCover, hasCoverArt } from "@/components/PlaybookCover";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/context";
import { Flash } from "@/components/Flash";
import { StatusBadge } from "@/components/curriculum/StatusBadge";
import { EditionButtons } from "@/components/curriculum/EditionButtons";
import { updatePlaybook, createEdition, grantEntitlement } from "../actions";

export default async function PlaybookEditor({ params, searchParams }: { params: Promise<{ playbookId: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ playbookId }, sp, ctx] = await Promise.all([params, searchParams, requireContext()]);
  const b = await db.playbook.findUnique({
    where: { id: playbookId },
    include: { editions: { orderBy: { createdAt: "asc" }, include: { _count: { select: { lessons: true } } } }, entitlements: true },
  });
  if (!b) notFound();
  const tenants = ctx.user.isSuperAdmin ? await db.tenant.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }) : [];
  const entitled = new Map(b.entitlements.map((e) => [e.tenantId, e]));
  const here = `/curriculum/${b.id}`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end gap-4">
        <span className="w-16 overflow-hidden rounded-md"><PlaybookCover slug={b.slug} title={b.title} coverColor={b.coverColor} size="thumb" /></span>
        <div>
          <p className="text-xs uppercase tracking-wide text-ink/50 dark:text-white/50">{b.levelLabel}</p>
          <h1 className="font-serif text-4xl font-semibold">{b.title}</h1>
          {!hasCoverArt(b.slug) && <p className="text-xs text-ink/50 dark:text-white/50">No cover art yet; a colour placeholder is shown.</p>}
        </div>
      </div>
      <Flash sp={sp} />

      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-semibold">Editions</h2>
        <p className="text-sm text-ink/60 dark:text-white/60">Students use the edition marked <strong>Current</strong> once it is published. To revise a published book, create a new edition from it, edit the copy, then publish it and make it current. Student progress stays with the edition they practiced.</p>
        <div className="card divide-y divide-ink/10 dark:divide-white/10">
          {b.editions.map((e) => (
            <div key={e.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
              <Link href={`/curriculum/editions/${e.id}`} className="flex-1 font-medium hover:underline">{e.version}<span className="ml-2 font-normal text-ink/60 dark:text-white/60">{e._count.lessons} lessons</span></Link>
              <StatusBadge status={e.status} current={e.isCurrent} />
              <EditionButtons id={e.id} status={e.status} current={e.isCurrent} lessons={e._count.lessons} returnTo={here} />
            </div>
          ))}
        </div>
        <form action={createEdition} className="card flex flex-wrap items-end gap-3 p-4">
          <input type="hidden" name="playbookId" value={b.id} />
          <label className="flex-1"><span className="label">New edition name</span><input name="version" required maxLength={60} className="input mt-1" placeholder="2nd Edition" /></label>
          <label><span className="label">Start from</span>
            <select name="fromEditionId" className="input mt-1" defaultValue={b.editions.find((e) => e.isCurrent)?.id ?? ""}>
              <option value="">Blank edition</option>
              {b.editions.map((e) => <option key={e.id} value={e.id}>Copy of {e.version}</option>)}
            </select>
          </label>
          <button className="btn-primary">Create edition</button>
        </form>
      </section>

      <section className="card p-6">
        <h2 className="font-serif text-2xl font-semibold">Details</h2>
        <form action={updatePlaybook} className="mt-4 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={b.id} />
          <label className="sm:col-span-2"><span className="label">Title</span><input name="title" defaultValue={b.title} required className="input mt-1" /></label>
          <label className="sm:col-span-2"><span className="label">Subtitle</span><input name="subtitle" defaultValue={b.subtitle ?? ""} className="input mt-1" /></label>
          <label className="sm:col-span-2"><span className="label">Description</span><textarea name="description" defaultValue={b.description ?? ""} rows={3} className="input mt-1" /></label>
          <label><span className="label">Level number</span><input name="level" type="number" min={1} max={10} defaultValue={b.level} className="input mt-1" /></label>
          <label><span className="label">Level label</span><input name="levelLabel" defaultValue={b.levelLabel} className="input mt-1" /></label>
          <label><span className="label">Author</span><input name="author" defaultValue={b.author} className="input mt-1" /></label>
          <label><span className="label">Publisher</span><input name="publisher" defaultValue={b.publisher} className="input mt-1" /></label>
          <label><span className="label">Cover colour (placeholder)</span><input name="coverColor" type="color" defaultValue={b.coverColor} className="input mt-1 h-11 p-1" /></label>
          <label><span className="label">Sort order</span><input name="sortOrder" type="number" min={0} max={1000} defaultValue={b.sortOrder} className="input mt-1" /></label>
          <div className="sm:col-span-2"><button className="btn-primary">Save details</button></div>
        </form>
      </section>

      {ctx.user.isSuperAdmin && (
        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-semibold">Schools with access</h2>
          <p className="text-sm text-ink/60 dark:text-white/60">Subscriptions will grant access automatically in Phase 3. Until then, grant it by hand.</p>
          <div className="card divide-y divide-ink/10 dark:divide-white/10">
            {tenants.map((t) => {
              const e = entitled.get(t.id);
              return (
                <form key={t.id} action={grantEntitlement} className="flex items-center gap-3 p-3 text-sm">
                  <input type="hidden" name="playbookId" value={b.id} />
                  <input type="hidden" name="tenantId" value={t.id} />
                  <input type="hidden" name="op" value={e ? "revoke" : "grant"} />
                  <span className="flex-1">{t.name}{e && <span className="ml-2 text-xs text-ink/50 dark:text-white/50">via {e.source}</span>}</span>
                  <button className={e ? "btn-ghost px-3 py-1" : "btn-gold px-3 py-1"}>{e ? "Revoke" : "Grant access"}</button>
                </form>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
