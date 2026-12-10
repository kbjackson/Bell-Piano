"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { pickMimeType, formatDuration } from "../lesson/recording";

/** Written feedback plus an optional spoken comment recorded in the browser. */
export function ReviewForm({ recordingId }: { recordingId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [audio, setAudio] = useState<{ blob: Blob; url: string } | null>(null);
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number>(0);

  const startAudio = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickMimeType();
      const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: r.mimeType || mime || "audio/webm" });
        setAudio({ blob, url: URL.createObjectURL(blob) });
        window.clearInterval(timer.current);
      };
      r.start();
      setSecs(0);
      timer.current = window.setInterval(() => setSecs((s) => s + 1), 1000);
      setRec(r);
    } catch {
      setError("Microphone access was blocked.");
    }
  };
  const stopAudio = () => { rec?.stop(); setRec(null); };

  const submit = async (decision: "approve" | "more" | "comment") => {
    if (!body.trim()) { setError("Write a short comment for the student."); return; }
    setBusy(true);
    setError(null);
    const fd = new FormData();
    fd.set("recordingId", recordingId);
    fd.set("body", body);
    fd.set("decision", decision);
    if (audio) fd.set("audio", audio.blob, "feedback");
    const res = await fetch("/api/feedback", { method: "POST", body: fd });
    setBusy(false);
    if (!res.ok) { setError((await res.json().catch(() => ({}))).error ?? "Could not save feedback"); return; }
    router.refresh();
  };

  return (
    <div className="mt-3 space-y-2">
      <textarea value={body} onChange={(e) => setBody(e.target.value)} className="input min-h-20" placeholder="Written feedback for the student…" aria-label="Written feedback" />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {!rec && !audio && <button type="button" className="btn-ghost px-3 py-1.5" onClick={startAudio}>🎙 Record spoken feedback</button>}
        {rec && <button type="button" className="btn bg-red-600 px-3 py-1.5 text-white" onClick={stopAudio}>■ Stop ({formatDuration(secs)})</button>}
        {audio && (
          <>
            <audio controls src={audio.url} className="h-9" />
            <button type="button" className="text-xs text-red-700 hover:underline" onClick={() => setAudio(null)}>Remove</button>
          </>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => submit("approve")} className="btn-gold px-3 py-1.5">Approve lesson</button>
        <button disabled={busy} onClick={() => submit("more")} className="btn-ghost px-3 py-1.5">Request more practice</button>
        <button disabled={busy} onClick={() => submit("comment")} className="btn-ghost px-3 py-1.5">Comment only</button>
      </div>
    </div>
  );
}
