import { setEditionState } from "@/app/(site)/curriculum/actions";

/** Publish / unpublish / make current / archive controls for one edition. */
export function EditionButtons({ id, status, current, lessons, returnTo }: { id: string; status: string; current: boolean; lessons: number; returnTo: string }) {
  const ops: [string, string][] = [];
  if (status !== "PUBLISHED") ops.push(["publish", "Publish"]);
  if (status === "PUBLISHED") ops.push(["unpublish", "Unpublish"]);
  if (!current && status === "PUBLISHED") ops.push(["makeCurrent", "Make current"]);
  if (status !== "ARCHIVED" && !current) ops.push(["archive", "Archive"]);
  return (
    <span className="flex flex-wrap gap-1">
      {ops.map(([op, label]) => (
        <form key={op} action={setEditionState}>
          <input type="hidden" name="editionId" value={id} />
          <input type="hidden" name="op" value={op} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <button className={op === "publish" ? "btn-gold px-3 py-1" : "btn-ghost px-3 py-1"} disabled={op === "publish" && lessons === 0}>{label}</button>
        </form>
      ))}
    </span>
  );
}
