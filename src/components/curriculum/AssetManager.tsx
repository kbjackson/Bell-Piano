"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PianoCredit, PlaySampleButton } from "@/components/lesson/PlaySampleButton";

type Sheet = { id: string; format: string; title: string | null; sizeBytes: number | null; inline: boolean };
type Audio = { id: string; title: string };

export function AssetManager({ lessonId, tempo, sheets, audio }: { lessonId: string; tempo: number | null; sheets: Sheet[]; audio: Audio[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const upload = async (kind: "sheet" | "audio", form: HTMLFormElement) => {
    setBusy(true);
    setMsg(null);
    const fd = new FormData(form);
    fd.set("kind", kind);
    fd.set("lessonId", lessonId);
    const res = await fetch("/api/curriculum/assets", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setMsg(data.error ?? "Upload failed"); return; }
    form.reset();
    setMsg(kind === "sheet" ? `Uploaded ${data.format} sheet music.` : "Uploaded reference audio.");
    router.refresh();
  };
  const remove = async (id: string, type: "sheet" | "audio") => {
    if (!window.confirm("Remove this file from the lesson?")) return;
    await fetch(`/api/curriculum/assets/${id}?type=${type}`, { method: "DELETE" });
    router.refresh();
  };
  const move = async (id: string, dir: "up" | "down") => {
    await fetch(`/api/curriculum/assets/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ dir }) });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-medium">Sheet music pages</h3>
        <ul className="mt-2 space-y-2 text-sm">
          {sheets.map((s, i) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-ink/5 p-2 dark:bg-white/5">
              <span className="rounded bg-ink px-1.5 py-0.5 text-[10px] text-white">{s.format}</span>
              <span className="min-w-0 flex-1 basis-3/5 truncate">{s.title ?? "Untitled"}{s.inline ? " · demo" : s.sizeBytes ? ` · ${(s.sizeBytes / 1024).toFixed(0)} KB` : ""}</span>
              {s.format === "MUSICXML" && <PlaySampleButton source={{ kind: "score", url: `/api/sheet/${s.id}`, tempo }} name={s.title ?? "this page"} className="btn-gold px-3 py-0.5 text-xs" />}
              <a href={`/api/sheet/${s.id}`} target="_blank" className="text-xs underline">View</a>
              <button className="btn-ghost px-2 py-0.5 text-xs" disabled={i === 0} onClick={() => move(s.id, "up")} aria-label="Move up">↑</button>
              <button className="btn-ghost px-2 py-0.5 text-xs" disabled={i === sheets.length - 1} onClick={() => move(s.id, "down")} aria-label="Move down">↓</button>
              <button className="text-xs text-red-700 hover:underline" onClick={() => remove(s.id, "sheet")}>Remove</button>
            </li>
          ))}
          {sheets.length === 0 && <li className="text-ink/50">No sheet music yet.</li>}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); upload("sheet", e.currentTarget); }} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-sm">File<input name="file" type="file" required accept=".pdf,.png,.svg,.musicxml,.xml,application/pdf,image/png,image/svg+xml" className="mt-1 block text-sm" /></label>
          <label className="text-sm">Title<input name="title" className="input mt-1 w-48" placeholder="optional" /></label>
          <button className="btn-primary" disabled={busy}>{busy ? "Uploading…" : "Upload sheet music"}</button>
        </form>
        <p className="mt-1 text-xs text-ink/50">PDF, PNG, SVG or uncompressed MusicXML, up to 20 MB. Multiple files show as pages.</p>
        <p className="mt-1 text-xs text-ink/50">“Play sample” plays the notes in MusicXML pages. PDF, PNG and SVG pages are pictures, so students hear the first reference audio below instead.</p>
        {sheets.some((s) => s.format === "MUSICXML") && <PianoCredit className="mt-1 text-xs text-ink/50" />}
      </div>
      <div>
        <h3 className="font-medium">Reference / demonstration audio</h3>
        <ul className="mt-2 space-y-2 text-sm">
          {audio.map((a) => (
            <li key={a.id} className="rounded-lg bg-ink/5 p-2 dark:bg-white/5">
              <div className="flex items-center justify-between"><span>{a.title}</span><button className="text-xs text-red-700 hover:underline" onClick={() => remove(a.id, "audio")}>Remove</button></div>
              <audio controls preload="none" src={`/api/reference/${a.id}`} className="mt-1 h-8 w-full" />
            </li>
          ))}
          {audio.length === 0 && <li className="text-ink/50">No reference audio yet.</li>}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); upload("audio", e.currentTarget); }} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-sm">File<input name="file" type="file" required accept="audio/*" className="mt-1 block text-sm" /></label>
          <label className="text-sm">Title<input name="title" className="input mt-1 w-48" placeholder="Reference performance" /></label>
          <button className="btn-primary" disabled={busy}>Upload audio</button>
        </form>
      </div>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </div>
  );
}
