import Link from "next/link";
import { PlaybookCover, ComingSoonCard } from "@/components/PlaybookCover";
import { getContext } from "@/lib/context";
import { db } from "@/lib/db";
import { entitledPlaybooks, completionPct } from "@/lib/curriculum";
import { KeyboardArt } from "@/components/KeyboardArt";
import { listTiers } from "@/lib/billing/tiers";
import { formatCents } from "@/lib/billing/money";

const STEPS = [
  "Open a lesson.",
  "Read the lesson instructions.",
  "Review the sheet music.",
  "Practice the musical exercise.",
  "Record your performance.",
  "Listen to your recording.",
  "Repeat as necessary.",
  "Mark the lesson as completed.",
  "Continue to the next lesson.",
];

const SCHEDULE = [
  { who: "Beginners", plan: "15–20 minutes a day, 5 days a week" },
  { who: "Developing students", plan: "25–30 minutes a day, 5–6 days a week" },
  { who: "Advanced students", plan: "45+ minutes a day, split into focused blocks" },
];

const LEVELS = [
  { level: 1, slug: "foundations", name: "Foundations", note: "Just starting out" },
  { level: 2, slug: "discovery", name: "Discovery", note: "Reading and playing simple pieces" },
  { level: 3, slug: "mastery", name: "Mastery", note: "Confident with scales and chords" },
  { level: 4, slug: "performance", name: "Performance", note: "Preparing for recitals" },
];

export default async function Landing() {
  const ctx = await getContext();
  const tiers = (await listTiers({ activeOnly: true })).filter((t) => t.showOnPricing);
  let resumeHref: string | null = null;
  let overview: { title: string; pct: number; done: number; total: number } | null = null;

  if (ctx?.studentProfileId) {
    const [books, progress, me] = await Promise.all([
      entitledPlaybooks(ctx.tenant.id),
      db.studentProgress.findMany({ where: { tenantId: ctx.tenant.id, studentProfileId: ctx.studentProfileId } }),
      db.user.findUnique({ where: { id: ctx.user.id }, select: { lastLessonId: true } }),
    ]);
    const book = books[0];
    if (book) {
      const lessons = book.editions[0].lessons;
      const st = progress.filter((p) => lessons.some((l) => l.id === p.lessonId)).map((p) => p.status);
      const pct = completionPct(st, lessons.length);
      overview = { title: book.title, pct, done: Math.round((pct / 100) * lessons.length), total: lessons.length };
      const last = lessons.find((l) => l.id === me?.lastLessonId);
      resumeHref = `/playbooks/${book.slug}/lessons/${last?.number ?? 1}`;
    }
  }
  const beginHref = ctx ? "/playbooks/foundations/lessons/1" : "/signup";

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div className="animate-fade-up">
            <p className="label">Susan Staples Bell Music Company presents</p>
            <h1 className="mt-4 font-serif text-5xl font-semibold leading-[1.05] sm:text-6xl">
              Your musical journey <em className="text-gold">starts here.</em>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink/70 dark:text-gray-300">
              Learn at your own pace, develop your piano skills, and discover the joy of making music. Bell Piano Academy is a modern digital method book: guided lessons, beautiful sheet music, and a practice studio that records every attempt.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={beginHref} className="btn-primary px-7 py-3 text-base">Begin Learning</Link>
              <Link href={resumeHref ?? "/login"} className="btn-ghost px-7 py-3 text-base">Resume Practice</Link>
            </div>
            <div className="mt-4 flex flex-wrap gap-4 text-sm">
              <a href="#levels" className="underline decoration-gold underline-offset-4">Select your skill level</a>
              <Link href="/playbooks" className="underline decoration-gold underline-offset-4">My Playbooks</Link>
              <Link href="/mic-test" className="underline decoration-gold underline-offset-4">Microphone setup &amp; test</Link>
            </div>
          </div>
          <div className="animate-fade-up [animation-delay:150ms]">
            <div className="card relative p-6">
              <KeyboardArt className="w-full" />
              <div className="mt-6 grid grid-cols-3 gap-3 text-center">
                {[["Learn", "Guided lessons"], ["Practice", "Record and listen"], ["Master", "Track your progress"]].map(([t, s]) => (
                  <div key={t} className="rounded-xl bg-ivory p-3 dark:bg-night">
                    <p className="font-serif text-xl font-semibold">{t}</p>
                    <p className="text-xs text-ink/60 dark:text-gray-400">{s}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Progress overview for signed-in students */}
      {overview && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="card flex flex-wrap items-center justify-between gap-6 p-6">
            <div>
              <p className="label">Your progress</p>
              <p className="mt-1 font-serif text-2xl font-semibold">{overview.title}</p>
              <p className="text-sm text-ink/60 dark:text-gray-400">{overview.done} of {overview.total} lessons completed</p>
            </div>
            <div className="flex-1 min-w-48">
              <div className="h-3 rounded-full bg-ink/10 dark:bg-white/10"><div className="h-3 rounded-full bg-gold" style={{ width: `${overview.pct}%` }} /></div>
            </div>
            {resumeHref && <Link href={resumeHref} className="btn-gold">Resume last lesson</Link>}
          </div>
        </section>
      )}

      {/* Welcome */}
      <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <p className="label">A welcome from Susan Staples Bell Music Company</p>
        <blockquote className="mt-4 font-serif text-2xl leading-relaxed sm:text-3xl">
          “Every pianist begins with a single note. Bell Piano Academy is here to guide each step, from your very first key to your first performance, so you can practice with confidence and hear yourself grow.”
        </blockquote>
        <p className="mt-3 text-xs text-ink/50 dark:text-gray-500">Placeholder welcome text — to be replaced with Susan’s approved message.</p>
      </section>

      {/* How it works */}
      <section className="bg-white py-16 dark:bg-night-soft">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="label">How Bell Piano Academy works</p>
          <h2 className="mt-2 font-serif text-4xl font-semibold">Nine simple steps, every lesson.</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-start gap-4 rounded-2xl border border-ink/10 p-5 dark:border-white/10">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink font-serif text-lg text-white dark:bg-gold dark:text-night">{i + 1}</span>
                <span className="pt-1.5">{s}</span>
              </li>
            ))}
          </ol>
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <p className="label">Recommended practice schedule</p>
              <ul className="mt-4 divide-y divide-ink/10 dark:divide-white/10">
                {SCHEDULE.map((s) => (
                  <li key={s.who} className="flex justify-between gap-4 py-3 text-sm"><span className="font-medium">{s.who}</span><span className="text-right text-ink/70 dark:text-gray-300">{s.plan}</span></li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-ink/50 dark:text-gray-500">Short, regular sessions beat long, occasional ones.</p>
            </div>
            <div className="card flex flex-col p-6">
              <p className="label">Introductory video</p>
              <div className="mt-4 grid flex-1 place-items-center rounded-xl bg-ink/5 p-10 text-center text-sm text-ink/60 dark:bg-white/5 dark:text-gray-400">
                An optional welcome video from Susan will appear here.
              </div>
              <Link href="/mic-test" className="btn-ghost mt-4 self-start">Set up and test your microphone</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Skill levels & library */}
      <section id="levels" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <p className="label">Select your skill level</p>
        <h2 className="mt-2 font-serif text-4xl font-semibold">The Bell Piano Academy playbook library</h2>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {LEVELS.map((l) =>
            l.level === 1 ? (
              <Link key={l.level} href={beginHref} className="group card overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
                <PlaybookCover slug={l.slug} title={`Bell Piano ${l.name}`} levelLabel={`Level ${l.level}`} className="transition duration-300 group-hover:scale-[1.02]" />
                <div className="p-4 text-sm">
                  <p className="text-ink/70 dark:text-gray-300">{l.note}</p>
                  <p className="mt-1 text-xs text-gold">Available now</p>
                </div>
              </Link>
            ) : (
              <ComingSoonCard key={l.level} slug={l.slug} title={`Bell Piano ${l.name}`} levelLabel={`Level ${l.level}`} description={l.note} />
            ),
          )}
        </div>
      </section>

      {/* Pricing (placeholder) */}
      <section className="bg-white py-16 dark:bg-night-soft">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="label">Plans</p>
          <h2 className="mt-2 font-serif text-4xl font-semibold">For students, families, teachers and studios</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {tiers.map((t) => (
              <div key={t.id} className="card p-6">
                <p className="font-medium">{t.name}</p>
                <p className="mt-2 font-serif text-4xl font-semibold">{t.monthlyPriceCents > 0 ? formatCents(t.monthlyPriceCents) : "Contact us"}{t.monthlyPriceCents > 0 && <span className="font-sans text-sm font-normal text-ink/60 dark:text-gray-400"> /mo</span>}</p>
                <ul className="mt-4 space-y-1.5 text-sm text-ink/70 dark:text-gray-300">
                  {t.features.map((f) => <li key={f}>✓ {f}</li>)}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-ink/50 dark:text-gray-500">Illustrative pricing — not yet confirmed.</p>
        </div>
      </section>
    </div>
  );
}
