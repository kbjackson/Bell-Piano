/**
 * Turns a MusicXML score into timed notes for the "Play sample" button.
 * Handles chords, several voices, staves and parts, ties, tempo marks, dynamics,
 * staccato, pedal, and repeats with first/second endings. Grace notes and
 * D.C./D.S. jumps are ignored.
 */
export type PlayedNote = { time: number; duration: number; midi: number; velocity: number };
export type Performance = { notes: PlayedNote[]; duration: number };

type RawNote = { at: number; len: number; midi: number; staff: string; voice: string; staccato: boolean; tieStart: boolean; tieStop: boolean };
type Mark<T> = { at: number; value: T };
type Measure = { len: number; notes: RawNote[]; dynamics: (Mark<number> & { staff: string })[]; pedal: Mark<boolean>[]; tempo: Mark<number>[] };
type Bar = { forward: boolean; backward: number; ending: number[] | null; endingStops: boolean };

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const DYNAMICS: Record<string, number> = { ppp: 0.25, pp: 0.32, p: 0.42, mp: 0.55, mf: 0.68, f: 0.84, ff: 0.95, fff: 1, sf: 0.9, sfz: 0.9, fp: 0.84 };
const BEAT: Record<string, number> = { whole: 4, half: 2, quarter: 1, eighth: 0.5, "16th": 0.25 };
const DEFAULT_VELOCITY = 0.65;
const MAX_MEASURES = 2000;

const kids = (el: Element, tag: string) => Array.from(el.children).filter((c) => c.tagName === tag);
const kid = (el: Element, tag: string) => kids(el, tag)[0];
const find = (el: Element, tag: string) => el.getElementsByTagName(tag)[0] as Element | undefined;
const text = (el: Element | undefined, tag: string) => (el && kid(el, tag)?.textContent?.trim()) || "";
const num = (s: string | null | undefined, fallback: number) => (s && Number.isFinite(Number(s)) ? Number(s) : fallback);

/** All positions and lengths are in quarter notes. */
function readPart(part: Element): Measure[] {
  let divisions = 1;
  let transpose = 0;
  return kids(part, "measure").map((m) => {
    const out: Measure = { len: 0, notes: [], dynamics: [], pedal: [], tempo: [] };
    let at = 0;
    let chordAt = 0;
    const tempo = (el: Element | undefined) => {
      const v = num(el?.getAttribute("tempo"), 0);
      if (v > 0) out.tempo.push({ at, value: v });
      return v > 0;
    };
    for (const el of Array.from(m.children)) {
      const len = num(text(el, "duration"), 0) / divisions;
      if (el.tagName === "attributes") {
        divisions = num(text(el, "divisions"), divisions) || 1;
        const t = kid(el, "transpose");
        if (t) transpose = num(text(t, "chromatic"), 0) + 12 * num(text(t, "octave-change"), 0);
      } else if (el.tagName === "backup") {
        at = Math.max(0, at - len);
      } else if (el.tagName === "forward") {
        at += len;
      } else if (el.tagName === "sound") {
        tempo(el);
      } else if (el.tagName === "direction") {
        const metronome = find(el, "metronome");
        if (!tempo(kid(el, "sound")) && metronome) {
          const beat = (BEAT[text(metronome, "beat-unit")] ?? 1) * (kid(metronome, "beat-unit-dot") ? 1.5 : 1);
          const perMinute = parseFloat(text(metronome, "per-minute"));
          if (perMinute > 0) out.tempo.push({ at, value: perMinute * beat });
        }
        const level = DYNAMICS[find(el, "dynamics")?.children[0]?.tagName ?? ""];
        if (level) out.dynamics.push({ at, value: level, staff: text(el, "staff") || "1" });
        const pedal = find(el, "pedal")?.getAttribute("type");
        if (pedal === "stop" || pedal === "change") out.pedal.push({ at, value: false });
        if (pedal === "start" || pedal === "change") out.pedal.push({ at, value: true });
      } else if (el.tagName === "note" && !kid(el, "grace") && !kid(el, "cue")) {
        const start = kid(el, "chord") ? chordAt : at;
        const pitch = kid(el, "pitch");
        if (pitch) {
          const ties = kids(el, "tie").map((t) => t.getAttribute("type"));
          out.notes.push({
            at: start,
            len,
            midi: 12 * (num(text(pitch, "octave"), 4) + 1) + (STEP[text(pitch, "step")] ?? 0) + num(text(pitch, "alter"), 0) + transpose,
            staff: text(el, "staff") || "1",
            voice: text(el, "voice") || "1",
            staccato: !!find(el, "staccato") || !!find(el, "staccatissimo"),
            tieStart: ties.includes("start"),
            tieStop: ties.includes("stop"),
          });
        }
        if (!kid(el, "chord")) {
          chordAt = at;
          at += len;
        }
      }
      out.len = Math.max(out.len, at);
    }
    return out;
  });
}

/** The order measures are heard in, with repeats written out. */
function playOrder(part: Element): number[] {
  let ending: number[] | null = null;
  const bars: Bar[] = kids(part, "measure").map((m) => {
    const bar: Bar = { forward: false, backward: 0, ending, endingStops: false };
    for (const line of kids(m, "barline")) {
      const repeat = kid(line, "repeat");
      if (repeat?.getAttribute("direction") === "forward") bar.forward = true;
      if (repeat?.getAttribute("direction") === "backward") bar.backward = Math.max(2, num(repeat.getAttribute("times"), 2));
      const e = kid(line, "ending");
      if (e?.getAttribute("type") === "start") bar.ending = ending = (e.getAttribute("number") ?? "1").split(/[\s,]+/).map(Number).filter(Boolean);
      else if (e) {
        ending = null;
        bar.endingStops = true;
      }
    }
    return bar;
  });
  const order: number[] = [];
  let pass = 1;
  let from = 0;
  for (let i = 0; i < bars.length && order.length < MAX_MEASURES; ) {
    const b = bars[i];
    if (b.forward && from !== i) {
      from = i;
      pass = 1;
    }
    if (b.ending && !b.ending.includes(pass)) {
      i++;
      continue;
    }
    order.push(i);
    if (b.backward > pass) {
      pass++;
      i = from;
      continue;
    }
    if (b.backward || b.endingStops) {
      pass = 1;
      from = i + 1;
    }
    i++;
  }
  return order;
}

export function performScore(doc: Document, fallbackTempo = 80): Performance {
  const partEls = Array.from(doc.getElementsByTagName("part"));
  if (!partEls.length) throw new Error("This sheet has no notes to play.");
  const parts = partEls.map(readPart);

  // Lay the measures end to end, in the order they are heard.
  let position = 0;
  const timeline = playOrder(partEls[0]).map((index) => {
    const start = position;
    position += Math.max(...parts.map((p) => p[index]?.len ?? 0));
    return { index, start };
  });
  const end = position;
  const collect = <T extends { at: number }>(measures: Measure[], pick: (m: Measure) => T[]): T[] =>
    timeline
      .flatMap(({ index, start }) => (measures[index] ? pick(measures[index]).map((x) => ({ ...x, at: x.at + start })) : []))
      .sort((a, b) => a.at - b.at);

  const tempos = parts.flatMap((p) => collect(p, (m) => m.tempo)).sort((a, b) => a.at - b.at);
  const seconds = (q: number) => {
    let time = 0;
    let at = 0;
    let bpm = fallbackTempo;
    for (const t of tempos) {
      if (t.at >= q) break;
      time += ((t.at - at) * 60) / bpm;
      at = t.at;
      bpm = t.value;
    }
    return time + ((q - at) * 60) / bpm;
  };

  const notes: PlayedNote[] = [];
  for (const measures of parts) {
    const dynamics = collect(measures, (m) => m.dynamics);
    const pedal = collect(measures, (m) => m.pedal);
    const velocity = (n: RawNote) => {
      // The latest mark applies to both hands, unless this staff has its own at the same spot.
      const before = dynamics.filter((d) => d.at <= n.at);
      const last = before.at(-1);
      return (before.filter((d) => d.at === last?.at && d.staff === n.staff).at(-1) ?? last)?.value ?? DEFAULT_VELOCITY;
    };
    const held = new Map<string, RawNote>();
    const sounding: RawNote[] = [];
    for (const n of collect(measures, (m) => m.notes)) {
      const key = `${n.staff}/${n.voice}/${n.midi}`;
      const open = held.get(key);
      held.delete(key);
      if (n.tieStop && open && Math.abs(open.at + open.len - n.at) < 0.01) {
        open.len += n.len;
        if (n.tieStart) held.set(key, open);
        continue;
      }
      if (n.tieStart) held.set(key, n);
      sounding.push(n);
    }
    for (const n of sounding) {
      let off = n.at + n.len * (n.staccato ? 0.5 : 0.97);
      if (pedal.filter((p) => p.at <= off).at(-1)?.value) off = pedal.find((p) => p.at > off && !p.value)?.at ?? end;
      const time = seconds(n.at);
      notes.push({ time, duration: seconds(off) - time, midi: n.midi, velocity: velocity(n) });
    }
  }
  if (!notes.length) throw new Error("This sheet has no notes to play.");
  notes.sort((a, b) => a.time - b.time || a.midi - b.midi);
  return { notes, duration: seconds(end) };
}
