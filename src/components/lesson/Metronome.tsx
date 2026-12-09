"use client";
import { useEffect, useRef, useState } from "react";

/** Web Audio metronome with look-ahead scheduling for a steady click. */
export function Metronome({ initialBpm = 72 }: { initialBpm?: number }) {
  const [bpm, setBpm] = useState(initialBpm);
  const [beats, setBeats] = useState(4);
  const [on, setOn] = useState(false);
  const [beat, setBeat] = useState(-1);
  const ac = useRef<AudioContext | null>(null);
  const next = useRef(0);
  const count = useRef(0);
  const timer = useRef<number>(0);
  const bpmRef = useRef(bpm);
  const beatsRef = useRef(beats);
  bpmRef.current = bpm;
  beatsRef.current = beats;

  useEffect(() => {
    if (!on) return;
    const ctx = ac.current ?? new AudioContext();
    ac.current = ctx;
    next.current = ctx.currentTime + 0.05;
    count.current = 0;
    const schedule = () => {
      while (next.current < ctx.currentTime + 0.12) {
        const accent = count.current % beatsRef.current === 0;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = accent ? 1500 : 1000;
        gain.gain.setValueAtTime(0.0001, next.current);
        gain.gain.exponentialRampToValueAtTime(accent ? 0.6 : 0.35, next.current + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, next.current + 0.05);
        osc.connect(gain).connect(ctx.destination);
        osc.start(next.current);
        osc.stop(next.current + 0.06);
        const b = count.current % beatsRef.current;
        window.setTimeout(() => setBeat(b), Math.max(0, (next.current - ctx.currentTime) * 1000));
        next.current += 60 / bpmRef.current;
        count.current++;
      }
    };
    timer.current = window.setInterval(schedule, 25);
    return () => { window.clearInterval(timer.current); setBeat(-1); };
  }, [on]);

  useEffect(() => () => { ac.current?.close().catch(() => {}); }, []);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <button className={on ? "btn-gold" : "btn-ghost"} onClick={() => setOn(!on)} aria-pressed={on}>{on ? "Stop" : "Start"} metronome</button>
        <div className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: beats }).map((_, i) => (
            <span key={i} className={`h-3 w-3 rounded-full ${beat === i ? (i === 0 ? "bg-gold" : "bg-ink dark:bg-white") : "bg-ink/15 dark:bg-white/15"}`} />
          ))}
        </div>
      </div>
      <label className="flex items-center gap-3 text-sm">
        <span className="w-16 tabular-nums">♩ = {bpm}</span>
        <input type="range" min={40} max={200} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="flex-1 accent-[#b08d57]" aria-label="Tempo (beats per minute)" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        Beats per measure
        <select className="input w-auto py-1" value={beats} onChange={(e) => setBeats(Number(e.target.value))}>
          {[2, 3, 4, 6].map((b) => <option key={b}>{b}</option>)}
        </select>
      </label>
    </div>
  );
}
