"use client";
import { PIANO_SAMPLES } from "@/lib/piano-samples";
import { performScore, type Performance } from "@/lib/score-playback";

/** What a "Play sample" button plays: an engraved sheet's own notes, or an audio file. */
export type SampleSource = { kind: "score" | "audio"; url: string; tempo?: number | null };
export type SampleState = { url: string | null; status: "idle" | "loading" | "playing"; error: string | null };

const IDLE: SampleState = { url: null, status: "idle", error: null };
const LOOK_AHEAD = 2; // seconds; background tabs only run timers about once a second
const RELEASE = 0.25;

let state = IDLE;
const listeners = new Set<() => void>();
const set = (next: SampleState) => {
  state = next;
  listeners.forEach((l) => l());
};
export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const getState = () => state;
export const getServerState = () => IDLE;

let ctx: AudioContext | null = null;
let run = 0; // a newer play() or stop() makes older async work give up
let cleanup: (() => void) | null = null;
const buffers = new Map<number, Promise<AudioBuffer>>();

const SAMPLE_NOTES = Object.keys(PIANO_SAMPLES).map(Number);
const nearest = (midi: number) => SAMPLE_NOTES.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));

async function fetchOk(url: string | URL) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("Could not load the music. Please try again.");
  return r;
}

function loadNote(ac: AudioContext, root: number) {
  let b = buffers.get(root);
  if (!b) {
    b = fetchOk(PIANO_SAMPLES[root]).then((r) => r.arrayBuffer()).then((d) => ac.decodeAudioData(d));
    b.catch(() => buffers.delete(root));
    buffers.set(root, b);
  }
  return b;
}

/** Plays the notes on the shared clock. Returns a function that stops them. */
function perform(ac: AudioContext, { notes, duration }: Performance, piano: Map<number, AudioBuffer>, onEnd: () => void) {
  const out = ac.createGain();
  const limiter = ac.createDynamicsCompressor();
  out.gain.value = 2; // the samples are quiet; the limiter catches loud chords
  out.connect(limiter).connect(ac.destination);
  const start = ac.currentTime + 0.1;
  let next = 0;
  const schedule = () => {
    for (; next < notes.length && start + notes[next].time < ac.currentTime + LOOK_AHEAD; next++) {
      const n = notes[next];
      const root = nearest(n.midi);
      const at = Math.max(ac.currentTime, start + n.time);
      const off = at + n.duration;
      const src = ac.createBufferSource();
      const gain = ac.createGain();
      src.buffer = piano.get(root)!;
      src.playbackRate.value = 2 ** ((n.midi - root) / 12);
      gain.gain.setValueAtTime(n.velocity, at);
      gain.gain.setValueAtTime(n.velocity, off);
      gain.gain.linearRampToValueAtTime(0, off + RELEASE);
      src.connect(gain).connect(out);
      src.start(at);
      src.stop(off + RELEASE);
    }
    if (ac.currentTime > start + duration + RELEASE) onEnd();
  };
  schedule();
  const timer = window.setInterval(schedule, 200);
  return () => {
    window.clearInterval(timer);
    out.gain.setTargetAtTime(0, ac.currentTime, 0.02);
    window.setTimeout(() => { out.disconnect(); limiter.disconnect(); }, 200);
  };
}

export function stopSample() {
  run++;
  cleanup?.();
  cleanup = null;
  if (state !== IDLE) set(IDLE);
}

/** Call from a click: browsers only allow sound that a person starts. */
export async function playSample(source: SampleSource) {
  stopSample();
  const mine = run;
  const { url } = source;
  const finish = () => { if (mine === run) stopSample(); };
  set({ url, status: "loading", error: null });
  try {
    if (source.kind === "audio") {
      const audio = new Audio(url);
      cleanup = () => audio.pause();
      audio.onended = finish;
      await audio.play();
    } else {
      const ac = (ctx ??= new AudioContext());
      const resumed = ac.resume();
      const xml = await fetchOk(url).then((r) => r.text());
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      if (doc.getElementsByTagName("parsererror").length) throw new Error("This sheet could not be read.");
      const music = performScore(doc, source.tempo ?? undefined);
      const roots = [...new Set(music.notes.map((n) => nearest(n.midi)))];
      const piano = new Map(await Promise.all(roots.map(async (r) => [r, await loadNote(ac, r)] as const)));
      await resumed;
      if (mine !== run) return;
      cleanup = perform(ac, music, piano, finish);
    }
    if (mine === run) set({ url, status: "playing", error: null });
  } catch (e) {
    if (mine !== run) return;
    stopSample();
    set({ url, status: "idle", error: source.kind === "audio" ? "This audio could not be played." : (e as Error).message });
  }
}
