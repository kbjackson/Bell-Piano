"use client";
import { useEffect, useRef, useState } from "react";
import { useMicrophone, LevelMeter } from "./useMicrophone";
import { stopSample } from "./samplePlayer";
import { pickMimeType, formatDuration } from "./recording";

export type SavedRecording = { id: string; createdAt: string; durationSec: number; status: "SAVED" | "SUBMITTED" | "REVIEWED" };

export function Recorder({ lessonId, initial, onStatus, enabled, enablePractice }: { lessonId: string; initial: SavedRecording[]; onStatus: (s: string) => void; enabled: boolean; enablePractice?: React.ReactNode }) {
  const mic = useMicrophone();
  const [state, setState] = useState<"idle" | "recording" | "paused" | "review">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [preview, setPreview] = useState<{ url: string; blob: Blob; duration: number } | null>(null);
  const [saved, setSaved] = useState<SavedRecording[]>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<number>(0);
  // Feature-detect after mount so server and client render the same markup.
  const [supported, setSupported] = useState(true);
  const [canPause, setCanPause] = useState(false);
  useEffect(() => {
    const ok = typeof window.MediaRecorder !== "undefined";
    setSupported(ok);
    setCanPause(ok && "pause" in MediaRecorder.prototype);
  }, []);

  useEffect(() => () => window.clearInterval(timer.current), []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  const startTimer = () => {
    window.clearInterval(timer.current);
    timer.current = window.setInterval(() => setElapsed((e) => e + 1), 1000);
  };

  const start = async () => {
    setMsg(null);
    const stream = mic.stream ?? (await mic.enable(mic.deviceId || undefined));
    if (!stream) return;
    stopSample(); // keep the sample out of the student's recording
    const mimeType = pickMimeType();
    const r = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    chunks.current = [];
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = () => {
      const blob = new Blob(chunks.current, { type: r.mimeType || mimeType || "audio/webm" });
      setPreview((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { url: URL.createObjectURL(blob), blob, duration: 0 };
      });
      setState("review");
    };
    r.start(1000);
    recRef.current = r;
    setElapsed(0);
    setState("recording");
    startTimer();
  };
  const pause = () => { recRef.current?.pause(); window.clearInterval(timer.current); setState("paused"); };
  const resume = () => { recRef.current?.resume(); startTimer(); setState("recording"); };
  const stop = () => {
    window.clearInterval(timer.current);
    setPreview(null);
    recRef.current?.stop();
  };
  const discard = () => { setPreview(null); setElapsed(0); setState("idle"); };

  const save = async (andSubmit = false) => {
    if (!preview) return;
    setBusy(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.set("file", preview.blob, "practice");
      fd.set("lessonId", lessonId);
      fd.set("durationSec", String(elapsed));
      const res = await fetch("/api/recordings", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      let rec: SavedRecording = data;
      onStatus("PRACTICED");
      if (andSubmit) rec = (await submit(rec.id, false)) ?? rec;
      setSaved((s) => [rec, ...s]);
      discard();
      setMsg(andSubmit ? "Saved and sent to your teacher." : "Recording saved.");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async (id: string, updateList = true) => {
    const res = await fetch(`/api/recordings/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "submit" }) });
    if (!res.ok) { setMsg("Could not submit recording."); return null; }
    onStatus("SUBMITTED_FOR_REVIEW");
    if (updateList) { setSaved((s) => s.map((r) => (r.id === id ? { ...r, status: "SUBMITTED" } : r))); setMsg("Sent to your teacher."); }
    return { ...(saved.find((r) => r.id === id) ?? { id, createdAt: new Date().toISOString(), durationSec: elapsed }), status: "SUBMITTED" as const };
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this recording permanently?")) return;
    const res = await fetch(`/api/recordings/${id}`, { method: "DELETE" });
    if (res.ok) setSaved((s) => s.filter((r) => r.id !== id));
  };

  if (!enabled)
    return (
      <div className="rounded-xl bg-ink/5 p-4 text-sm dark:bg-white/5">
        <p>You’re viewing this lesson as staff. To record and track your own practice, turn on a personal practice profile.</p>
        {enablePractice}
      </div>
    );
  if (!supported) return <p className="text-sm text-red-700">Your browser does not support audio recording. Try the latest Chrome, Edge, Firefox or Safari.</p>;

  const live = state === "recording" || state === "paused";
  return (
    <div className="space-y-4">
      {!mic.stream && state === "idle" ? (
        <div className="rounded-xl bg-ink/5 p-4 text-sm dark:bg-white/5">
          <p>Bell Piano Academy only uses your microphone when you ask it to.</p>
          <button className="btn-primary mt-3" onClick={() => mic.enable()}>Enable microphone</button>
        </div>
      ) : (
        <div className="space-y-2">
          {mic.devices.length > 1 && (
            <select className="input" value={mic.deviceId} onChange={(e) => mic.selectDevice(e.target.value)} disabled={live} aria-label="Microphone">
              {mic.devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>)}
            </select>
          )}
          <LevelMeter level={mic.level} />
        </div>
      )}
      {mic.error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{mic.error}</p>}

      <div className="flex items-center gap-3">
        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm tabular-nums ${state === "recording" ? "bg-red-600 text-white" : "bg-ink/5 dark:bg-white/10"}`} aria-live="polite">
          {state === "recording" && <span className="h-2 w-2 animate-pulse rounded-full bg-white" />}
          {state === "recording" ? "Recording" : state === "paused" ? "Paused" : "Ready"} · {formatDuration(elapsed)}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {!live && state !== "review" && <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={start}>● Start recording</button>}
        {state === "recording" && canPause && <button className="btn-ghost" onClick={pause}>❚❚ Pause</button>}
        {state === "paused" && <button className="btn-ghost" onClick={resume}>▶ Resume</button>}
        {live && <button className="btn-primary" onClick={stop}>■ Stop</button>}
      </div>

      {state === "review" && preview && (
        <div className="rounded-xl border border-gold/40 bg-gold-soft/30 p-3">
          <p className="mb-2 text-sm font-medium">Listen to your take</p>
          <audio controls src={preview.url} className="w-full" />
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary" disabled={busy} onClick={() => save(false)}>Save recording</button>
            <button className="btn-gold" disabled={busy} onClick={() => save(true)}>Save &amp; submit to teacher</button>
            <button className="btn-ghost" disabled={busy} onClick={discard}>Delete</button>
          </div>
        </div>
      )}
      {msg && <p className="text-sm text-ink/70 dark:text-gray-300" role="status">{msg}</p>}

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-gray-400">Saved attempts ({saved.length})</p>
        {saved.length === 0 ? (
          <p className="text-sm text-ink/50 dark:text-gray-500">No recordings yet. Record as many attempts as you like.</p>
        ) : (
          <ul className="space-y-3">
            {saved.map((r, i) => (
              <li key={r.id} className="rounded-xl border border-ink/10 p-3 dark:border-white/10">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span suppressHydrationWarning>Attempt {saved.length - i} · {new Date(r.createdAt).toLocaleString()} · {formatDuration(r.durationSec)}</span>
                  <span className={r.status === "SAVED" ? "text-ink/50 dark:text-gray-400" : "text-gold"}>{r.status === "SAVED" ? "Saved" : r.status === "SUBMITTED" ? "Submitted" : "Reviewed"}</span>
                </div>
                <audio controls preload="none" src={`/api/recordings/${r.id}/audio`} className="w-full" />
                <div className="mt-2 flex gap-2">
                  {r.status === "SAVED" && <button className="btn-ghost px-3 py-1 text-xs" onClick={() => submit(r.id)}>Submit to teacher</button>}
                  <button className="btn-ghost px-3 py-1 text-xs text-red-700 dark:text-red-300" onClick={() => remove(r.id)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
