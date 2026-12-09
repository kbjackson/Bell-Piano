"use client";
import { useEffect, useRef, useState } from "react";
import { useMicrophone, LevelMeter } from "./lesson/useMicrophone";
import { pickMimeType } from "./lesson/recording";

export function MicTest() {
  const mic = useMicrophone();
  const [url, setUrl] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const [fmt, setFmt] = useState<string | undefined>();
  useEffect(() => setFmt(pickMimeType()), []);

  const test = () => {
    if (!mic.stream) return;
    const chunks: Blob[] = [];
    const r = new MediaRecorder(mic.stream, fmt ? { mimeType: fmt } : undefined);
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = () => { if (url) URL.revokeObjectURL(url); setUrl(URL.createObjectURL(new Blob(chunks, { type: r.mimeType }))); };
    r.start();
    rec.current = r;
    setLeft(5);
    let n = 5;
    const t = window.setInterval(() => { n--; setLeft(n); if (n <= 0) { window.clearInterval(t); r.stop(); } }, 1000);
  };

  return (
    <div className="space-y-4">
      {!mic.stream ? (
        <button className="btn-primary" onClick={() => mic.enable()}>Enable microphone</button>
      ) : (
        <>
          {mic.devices.length > 0 && (
            <select className="input" value={mic.deviceId} onChange={(e) => mic.selectDevice(e.target.value)} aria-label="Microphone">
              {mic.devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>)}
            </select>
          )}
          <LevelMeter level={mic.level} />
          <div className="flex gap-2">
            <button className="btn bg-red-600 text-white" onClick={test} disabled={left > 0}>{left > 0 ? `Recording… ${left}` : "Record 5-second test"}</button>
            <button className="btn-ghost" onClick={mic.disable}>Turn off microphone</button>
          </div>
          {url && <audio controls src={url} className="w-full" />}
        </>
      )}
      {mic.error && <p role="alert" className="text-sm text-red-700">{mic.error}</p>}
      <p className="text-xs text-ink/60 dark:text-gray-400">Recording format for this browser: {fmt ?? "browser default"}</p>
    </div>
  );
}
