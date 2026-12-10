import type { ContentStatus } from "@prisma/client";

const STYLE: Record<ContentStatus, string> = {
  PUBLISHED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  DRAFT: "bg-ink/5 dark:bg-white/10",
  ARCHIVED: "bg-ink/10 text-ink/60 dark:bg-white/5 dark:text-white/50",
};
const LABEL: Record<ContentStatus, string> = { PUBLISHED: "Published", DRAFT: "Draft", ARCHIVED: "Archived" };

export function StatusBadge({ status, current }: { status: ContentStatus; current?: boolean }) {
  return (
    <span className="inline-flex gap-1">
      <span className={`rounded-full px-2.5 py-1 text-xs ${STYLE[status]}`}>{LABEL[status]}</span>
      {current && <span className="rounded-full bg-gold/20 px-2.5 py-1 text-xs text-ink dark:text-gold">Current</span>}
    </span>
  );
}
