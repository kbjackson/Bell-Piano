/** Decorative, original SVG keyboard illustration (no third-party imagery). */
export function KeyboardArt({ className = "" }: { className?: string }) {
  const whites = Array.from({ length: 15 });
  const blackPattern = [1, 1, 0, 1, 1, 1, 0];
  return (
    <svg viewBox="0 0 450 160" className={className} role="img" aria-label="Piano keyboard illustration">
      <defs>
        <linearGradient id="kw" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#ece6da" /></linearGradient>
        <linearGradient id="kb" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2a3550" /><stop offset="1" stopColor="#10141f" /></linearGradient>
      </defs>
      <rect x="0" y="0" width="450" height="160" rx="14" fill="#1f2a44" />
      <rect x="10" y="10" width="430" height="10" rx="3" fill="#b08d57" opacity=".85" />
      {whites.map((_, i) => (
        <rect key={i} x={12 + i * 28.4} y="26" width="27" height="124" rx="3" fill="url(#kw)" />
      ))}
      {whites.slice(0, 14).map((_, i) =>
        blackPattern[i % 7] ? <rect key={`b${i}`} x={12 + i * 28.4 + 19} y="26" width="17" height="76" rx="2.5" fill="url(#kb)" /> : null,
      )}
    </svg>
  );
}
