"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AccountTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Account sections" className="flex gap-1 overflow-x-auto border-b border-ink/10 dark:border-white/10">
      {tabs.map((t) => {
        const active = t.href === "/account" ? path === "/account" : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm transition ${active ? "border-gold font-medium text-ink dark:text-white" : "border-transparent text-ink/60 hover:text-ink dark:text-gray-400 dark:hover:text-white"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
