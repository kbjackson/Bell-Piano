import { BellWordmark } from "./BellLogo";

export function Footer() {
  const year = new Date().getFullYear(); // updates automatically every year
  return (
    <footer className="relative mt-16 border-t border-ink/[0.07] bg-gradient-to-b from-transparent to-gold-soft/25 py-10 text-center text-sm text-ink/60 dark:border-white/10 dark:to-white/[0.02] dark:text-gray-400">
      <span aria-hidden="true" className="absolute inset-x-0 -top-px mx-auto h-px max-w-md bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
      <BellWordmark className="mx-auto mb-4 h-20 w-auto opacity-90" />
      <p>© {year} Susan Staples Bell Music Company. All rights reserved.</p>
      <p className="mt-1 text-xs tracking-wide text-ink/45 dark:text-gray-500">Bell Piano Academy™ · Learn. Practice. Record. Master.</p>
    </footer>
  );
}
