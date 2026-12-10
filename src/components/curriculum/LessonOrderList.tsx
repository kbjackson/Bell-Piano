"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

type L = { id: string; number: number; title: string; objective: string; assets: number };

/** Drag-and-drop lesson ordering, with up/down buttons for keyboard and touch users. */
export function LessonOrderList({ editionId, lessons }: { editionId: string; lessons: L[] }) {
  const router = useRouter();
  const [items, setItems] = useState(lessons);
  const [dragId, setDragId] = useState<string | null>(null);
  const [state, setState] = useState<"" | "saving" | "saved" | "error">("");
  const dirty = items.some((l, i) => l.id !== lessons[i]?.id);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    setItems(next);
    setState("");
  };
  const save = async () => {
    setState("saving");
    const res = await fetch(`/api/curriculum/editions/${editionId}/order`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ lessonIds: items.map((l) => l.id) }) });
    setState(res.ok ? "saved" : "error");
    if (res.ok) router.refresh();
  };

  return (
    <div>
      <ol className="space-y-2">
        {items.map((l, i) => (
          <li
            key={l.id}
            draggable
            onDragStart={() => setDragId(l.id)}
            onDragOver={(e) => { e.preventDefault(); const from = items.findIndex((x) => x.id === dragId); if (from >= 0 && from !== i) move(from, i); }}
            onDragEnd={() => setDragId(null)}
            className={`flex items-center gap-3 rounded-xl border bg-white p-3 dark:bg-night ${dragId === l.id ? "border-gold opacity-60" : "border-ink/10 dark:border-white/10"}`}
          >
            <span className="cursor-grab select-none text-ink/40" aria-hidden="true">⋮⋮</span>
            <span className="w-8 text-center font-serif text-lg tabular-nums">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <Link href={`/curriculum/lessons/${l.id}`} className="block truncate font-medium hover:underline">{l.title}</Link>
              <span className="block truncate text-xs text-ink/60">{l.objective || "No objective yet"} · {l.assets} file{l.assets === 1 ? "" : "s"}</span>
            </span>
            <span className="flex gap-1">
              <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${l.title} up`}>↑</button>
              <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => move(i, i + 1)} disabled={i === items.length - 1} aria-label={`Move ${l.title} down`}>↓</button>
            </span>
          </li>
        ))}
      </ol>
      {items.length > 1 && (
        <div className="mt-3 flex items-center gap-3">
          <button className="btn-primary" onClick={save} disabled={!dirty || state === "saving"}>Save order</button>
          {dirty && <button className="btn-ghost" onClick={() => setItems(lessons)}>Reset</button>}
          <span className="text-sm text-ink/60" role="status">{state === "saving" ? "Saving…" : state === "saved" ? "Order saved. Lessons renumbered and unlock chain updated." : state === "error" ? "Could not save order." : dirty ? "Unsaved changes" : "Drag lessons or use the arrows to reorder."}</span>
        </div>
      )}
    </div>
  );
}
