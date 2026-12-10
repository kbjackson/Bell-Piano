import { CopyLink } from "./CopyLink";

export function Flash({ sp }: { sp: { ok?: string; error?: string; link?: string } }) {
  if (sp.error) return <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{sp.error}</p>;
  if (sp.ok)
    return (
      <div role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
        <p>{sp.ok}</p>
        {sp.link && <CopyLink url={sp.link} />}
      </div>
    );
  return null;
}
