"use client";
import { useEffect, useSyncExternalStore } from "react";
import { getServerState, getState, playSample, stopSample, subscribe, type SampleSource } from "./samplePlayer";

/** Plays a lesson's music on a piano sound. Only one sample plays at a time. */
export function PlaySampleButton({ source, name, className = "btn-gold px-3 py-1.5" }: { source: SampleSource; name: string; className?: string }) {
  const s = useSyncExternalStore(subscribe, getState, getServerState);
  const mine = s.url === source.url;
  const active = mine && s.status !== "idle";

  // Turning the page or leaving the lesson stops the music.
  useEffect(() => () => { if (getState().url === source.url) stopSample(); }, [source.url]);

  return (
    <>
      <button type="button" className={className} onClick={() => (active ? stopSample() : playSample(source))} aria-label={`${active ? "Stop" : "Play sample of"} ${name}`}>
        {!active ? "▶ Play sample" : s.status === "loading" ? "Loading…" : "■ Stop"}
      </button>
      {mine && s.error && <span role="alert" className="text-xs text-red-700 dark:text-red-300">{s.error}</span>}
    </>
  );
}

/** Credit required by the piano samples' license (src/assets/piano/LICENSE.txt). */
export function PianoCredit({ className }: { className?: string }) {
  return (
    <p className={className}>
      Piano sound: <a className="underline" href="https://archive.org/details/SalamanderGrandPianoV3" target="_blank" rel="noreferrer">Salamander Grand Piano</a> by Alexander Holm, shortened, <a className="underline" href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>
    </p>
  );
}
