/**
 * PLACEHOLDER logo mark (bell silhouette over piano keys). Replace with the
 * approved Bell Piano logo asset when available — swap this component only.
 */
export function BellMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="23" className="fill-ink dark:fill-gold" />
      <path d="M24 9c-5.5 0-9 4.3-9 10v6.5l-3 4.5h24l-3-4.5V19c0-5.7-3.5-10-9-10z" className="fill-gold dark:fill-night" />
      <circle cx="24" cy="33.5" r="2.6" className="fill-gold dark:fill-night" />
      <g className="fill-ivory dark:fill-night-soft">
        <rect x="13" y="36" width="4.6" height="5" rx=".6" />
        <rect x="18.8" y="36" width="4.6" height="5" rx=".6" />
        <rect x="24.6" y="36" width="4.6" height="5" rx=".6" />
        <rect x="30.4" y="36" width="4.6" height="5" rx=".6" />
      </g>
    </svg>
  );
}

export function BellLogo({ subtitle }: { subtitle?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <BellMark />
      <span className="leading-tight">
        <span className="block font-serif text-2xl font-semibold tracking-tight">
          Bell Piano<sup className="ml-0.5 text-[0.55em] font-sans font-normal">™</sup>
        </span>
        {subtitle && <span className="block text-[11px] uppercase tracking-[0.18em] text-ink/60 dark:text-gray-400">{subtitle}</span>}
      </span>
    </span>
  );
}
