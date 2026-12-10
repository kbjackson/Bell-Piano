/** Formats cents as US dollars, e.g. 999 → "$9.99". */
export function formatCents(cents: number | null | undefined, opts: { signed?: boolean } = {}) {
  if (cents === null || cents === undefined) return "—";
  const abs = Math.abs(cents) / 100;
  const s = abs.toLocaleString("en-US", { style: "currency", currency: "USD" });
  if (cents < 0) return `−${s}`;
  return opts.signed && cents > 0 ? `+${s}` : s;
}

/** Parses "9.99", "$1,299" or "10" into cents. Returns null if not a valid non-negative amount. */
export function parseDollars(input: unknown): number | null {
  if (typeof input !== "string") return null;
  const s = input.trim().replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}
