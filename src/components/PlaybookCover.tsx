import type { StaticImageData } from "next/image";
import foundations from "@/assets/covers/foundations.webp";
import foundationsThumb from "@/assets/covers/foundations-thumb.webp";
import discovery from "@/assets/covers/discovery.webp";
import discoveryThumb from "@/assets/covers/discovery-thumb.webp";
import mastery from "@/assets/covers/mastery.webp";
import masteryThumb from "@/assets/covers/mastery-thumb.webp";
import performance from "@/assets/covers/performance.webp";
import performanceThumb from "@/assets/covers/performance-thumb.webp";

/**
 * Cover art supplied by Ken (Dec 2026), keyed by playbook slug. Imported
 * statically so it is served from /_next/static/media/ (xCloud only proxies
 * /_next/ for image files). Playbooks without art fall back to a colour card.
 */
const ART: Record<string, { full: StaticImageData; thumb: StaticImageData }> = {
  foundations: { full: foundations, thumb: foundationsThumb },
  discovery: { full: discovery, thumb: discoveryThumb },
  mastery: { full: mastery, thumb: masteryThumb },
  performance: { full: performance, thumb: performanceThumb },
};

export const hasCoverArt = (slug: string) => slug in ART;

type Props = { slug: string; title: string; levelLabel?: string; coverColor?: string; size?: "full" | "thumb"; className?: string };

export function PlaybookCover({ slug, title, levelLabel, coverColor = "#1f2a44", size = "full", className = "" }: Props) {
  const art = ART[slug];
  if (art) {
    const img = art[size];
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={img.src} width={img.width} height={img.height} alt={`${title} cover`} loading="lazy" decoding="async" className={`block aspect-[600/770] h-auto w-full object-cover ${className}`} />
    );
  }
  if (size === "thumb") return <span className={`block aspect-[600/770] w-full rounded ${className}`} style={{ background: coverColor }} aria-hidden />;
  return (
    <div className={`flex aspect-[600/770] flex-col justify-between p-5 text-white ${className}`} style={{ background: coverColor }}>
      {levelLabel && <span className="text-xs uppercase tracking-[0.2em] text-gold-soft">{levelLabel}</span>}
      <span className="font-serif text-3xl font-semibold leading-tight">{title}</span>
    </div>
  );
}

/**
 * A playbook that is not released yet: greyed out and deliberately not a link,
 * so it cannot be clicked or tabbed to.
 */
export function ComingSoonCard({ slug, title, levelLabel, coverColor, description }: { slug: string; title: string; levelLabel?: string; coverColor?: string; description: string }) {
  return (
    <div className="card cursor-default select-none overflow-hidden" aria-disabled="true">
      <div className="relative">
        <PlaybookCover slug={slug} title={title} levelLabel={levelLabel} coverColor={coverColor} className="opacity-60 grayscale" />
        <span className="absolute right-3 top-3 rounded-full bg-ink/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white dark:bg-black/70">Coming soon</span>
      </div>
      <div className="p-4 text-sm text-ink/50 dark:text-gray-500">
        <p>{description}</p>
      </div>
    </div>
  );
}
