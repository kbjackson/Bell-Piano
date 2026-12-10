import { BellWordmark } from "./BellLogo";

export function Footer() {
  const year = new Date().getFullYear(); // updates automatically every year
  return (
    <footer className="mt-16 border-t border-ink/10 py-8 text-center text-sm text-ink/60 dark:border-white/10 dark:text-gray-400">
      <BellWordmark className="mx-auto mb-4 h-20 w-auto opacity-90" />
      <p>© {year} Susan Staples Bell Music Company. All rights reserved.</p>
      <p className="mt-1 text-xs">Bell Piano Academy™ · Learn. Practice. Record. Master.</p>
    </footer>
  );
}
