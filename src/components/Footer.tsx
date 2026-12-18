import { BellWordmark } from "./BellLogo";

export function Footer() {
  const year = new Date().getFullYear(); // updates automatically every year
  return (
    <footer className="dark brand-band relative mt-20 border-t border-gold/30 py-12 text-center text-sm text-gray-400 print:bg-none print:text-ink">
      <span aria-hidden="true" className="absolute inset-x-0 -top-px mx-auto h-px max-w-2xl bg-gradient-to-r from-transparent via-gold to-transparent" />
      <BellWordmark className="mx-auto mb-4 h-20 w-auto opacity-90" />
      <p>© {year} Susan Staples Bell Music Company. All rights reserved.</p>
      <p className="mt-2 text-xs uppercase tracking-[0.25em] text-gold/80">Bell Piano Academy™ · Learn. Practice. Record. Master.</p>
    </footer>
  );
}
