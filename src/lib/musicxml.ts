/**
 * Tiny compact-notation → MusicXML generator used for Bell Piano Academy's original
 * demonstration exercises. Production curriculum will be uploaded as
 * publisher-authorised MusicXML / PDF / SVG instead.
 *
 * Token syntax (space separated, `|` separates measures):
 *   C4q        pitch + octave + duration (w h q e), optional "." for dotted
 *   F#4h  Bb3q accidentals
 *   C4+E4+G4w  chord
 *   Rq         rest
 *   C4q@1      fingering
 *   C4q'       staccato
 *   C4q(  E4q) slur start / stop
 *   !p !mf !f  dynamics, also !pp !mp !ff (applies to the next note)
 *   *Ped *Up   pedal down / up text marks
 */

export type Exercise = {
  title: string;
  time?: [number, number];
  keyFifths?: number;
  tempo?: number;
  treble?: string;
  bass?: string;
};

const DIV = 4; // divisions per quarter note
const DUR: Record<string, { ticks: number; type: string }> = {
  w: { ticks: 16, type: "whole" },
  h: { ticks: 8, type: "half" },
  q: { ticks: 4, type: "quarter" },
  e: { ticks: 2, type: "eighth" },
};

export type ParsedNote = {
  pitches: { step: string; alter: number; octave: number }[]; // empty = rest
  ticks: number;
  type: string;
  dotted: boolean;
  fingering?: string;
  staccato?: boolean;
  slur?: "start" | "stop";
  dynamic?: string;
  pedal?: "start" | "stop";
};

export function parseToken(token: string): Omit<ParsedNote, "dynamic" | "pedal"> {
  const m = token.match(/^([A-G0-9#b+R]+?)([whqe])(\.)?(@\d)?(')?([()])?$/);
  if (!m) throw new Error(`Bad note token: ${token}`);
  const [, pitchPart, d, dot, fing, stac, slur] = m;
  const dur = DUR[d];
  const pitches =
    pitchPart === "R"
      ? []
      : pitchPart.split("+").map((p) => {
          const pm = p.match(/^([A-G])(#|b)?(\d)$/);
          if (!pm) throw new Error(`Bad pitch: ${p}`);
          return { step: pm[1], alter: pm[2] === "#" ? 1 : pm[2] === "b" ? -1 : 0, octave: Number(pm[3]) };
        });
  return {
    pitches,
    ticks: dot ? dur.ticks * 1.5 : dur.ticks,
    type: dur.type,
    dotted: !!dot,
    fingering: fing?.slice(1),
    staccato: !!stac,
    slur: slur === "(" ? "start" : slur === ")" ? "stop" : undefined,
  };
}

export function parseVoice(src: string): ParsedNote[][] {
  return src
    .split("|")
    .map((m) => m.trim())
    .filter(Boolean)
    .map((measure) => {
      const notes: ParsedNote[] = [];
      let pendingDyn: string | undefined;
      let pendingPed: "start" | "stop" | undefined;
      for (const tok of measure.split(/\s+/)) {
        if (tok.startsWith("!")) { pendingDyn = tok.slice(1); continue; }
        if (tok === "*Ped") { pendingPed = "start"; continue; }
        if (tok === "*Up") { pendingPed = "stop"; continue; }
        notes.push({ ...parseToken(tok), dynamic: pendingDyn, pedal: pendingPed });
        pendingDyn = undefined;
        pendingPed = undefined;
      }
      return notes;
    });
}

export function measureTicks(notes: ParsedNote[]) {
  return notes.reduce((s, n) => s + n.ticks, 0);
}

/** Alteration a key signature already gives a step (so no accidental is printed). */
function keyAlter(step: string, fifths: number) {
  const order = "FCGDAEB";
  if (fifths > 0) return order.slice(0, fifths).includes(step) ? 1 : 0;
  return fifths < 0 && order.slice(fifths).includes(step) ? -1 : 0;
}

/** Beam state per note: runs of eighth notes joined within each beam group. */
export function beams(notes: ParsedNote[], groupTicks: number): (undefined | "begin" | "continue" | "end")[] {
  let at = 0;
  const group = notes.map((n) => {
    const g = n.type === "eighth" && !n.dotted && n.pitches.length ? Math.floor(at / groupTicks) : -1;
    at += n.ticks;
    return g;
  });
  return group.map((g, i) => {
    if (g < 0) return undefined;
    const before = i > 0 && group[i - 1] === g;
    const after = group[i + 1] === g;
    return before ? (after ? "continue" : "end") : after ? "begin" : undefined;
  });
}

function noteXml(n: ParsedNote, staff: number, fifths: number, beam?: string): string {
  const dirs: string[] = [];
  if (n.dynamic)
    dirs.push(
      `<direction placement="below"><direction-type><dynamics><${n.dynamic}/></dynamics></direction-type><staff>${staff}</staff></direction>`,
    );
  if (n.pedal)
    dirs.push(
      `<direction placement="below"><direction-type><pedal type="${n.pedal}" line="no"/></direction-type><staff>${staff}</staff></direction>`,
    );
  const common = (chord: boolean, p?: ParsedNote["pitches"][number]) => {
    const pitch = p
      ? `<pitch><step>${p.step}</step>${p.alter ? `<alter>${p.alter}</alter>` : ""}<octave>${p.octave}</octave></pitch>`
      : `<rest/>`;
    const notations: string[] = [];
    if (!chord) {
      if (n.slur) notations.push(`<slur type="${n.slur}" number="1"/>`);
      if (n.staccato) notations.push(`<articulations><staccato/></articulations>`);
      if (n.fingering) notations.push(`<technical><fingering>${n.fingering}</fingering></technical>`);
    }
    const acc = p && p.alter !== keyAlter(p.step, fifths) ? `<accidental>${p.alter > 0 ? "sharp" : p.alter < 0 ? "flat" : "natural"}</accidental>` : "";
    return `<note>${chord ? "<chord/>" : ""}${pitch}<duration>${n.ticks}</duration><voice>${staff}</voice><type>${n.type}</type>${n.dotted ? "<dot/>" : ""}${acc}<staff>${staff}</staff>${!chord && beam ? `<beam number="1">${beam}</beam>` : ""}${notations.length ? `<notations>${notations.join("")}</notations>` : ""}</note>`;
  };
  if (n.pitches.length === 0) return dirs.join("") + common(false);
  return dirs.join("") + n.pitches.map((p, i) => common(i > 0, p)).join("");
}

export function toMusicXml(ex: Exercise, composer = "Bell Piano Academy demo exercise"): string {
  const [beats, beatType] = ex.time ?? [4, 4];
  const treble = ex.treble ? parseVoice(ex.treble) : [];
  const bass = ex.bass ? parseVoice(ex.bass) : [];
  const grand = treble.length > 0 && bass.length > 0;
  const count = Math.max(treble.length, bass.length);
  const expected = (beats * DIV * 4) / beatType;
  const fifths = ex.keyFifths ?? 0;
  const voice = (notes: ParsedNote[], staff: number) => {
    const b = beams(notes, beatType === 4 && beats === 4 ? DIV * 2 : expected);
    return notes.map((n, k) => noteXml(n, staff, fifths, b[k])).join("");
  };
  const measures: string[] = [];
  for (let i = 0; i < count; i++) {
    let body = "";
    if (i === 0) {
      const clefs = grand
        ? `<staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>`
        : treble.length
          ? `<clef><sign>G</sign><line>2</line></clef>`
          : `<clef><sign>F</sign><line>4</line></clef>`;
      body += `<attributes><divisions>${DIV}</divisions><key><fifths>${fifths}</fifths></key><time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>${clefs}</attributes>`;
      if (ex.tempo)
        body += `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${ex.tempo}</per-minute></metronome></direction-type><sound tempo="${ex.tempo}"/></direction>`;
    }
    const tm = treble[i];
    const bm = bass[i];
    if (tm) {
      if (measureTicks(tm) !== expected) throw new Error(`${ex.title}: treble measure ${i + 1} has wrong length`);
      body += voice(tm, 1);
    }
    if (bm) {
      if (measureTicks(bm) !== expected) throw new Error(`${ex.title}: bass measure ${i + 1} has wrong length`);
      if (tm) body += `<backup><duration>${expected}</duration></backup>`;
      body += voice(bm, grand ? 2 : 1);
    }
    if (i === count - 1) body += `<barline location="right"><bar-style>light-heavy</bar-style></barline>`;
    measures.push(`<measure number="${i + 1}">${body}</measure>`);
  }
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0"><work><work-title>${esc(ex.title)}</work-title></work><identification><creator type="composer">${esc(composer)}</creator></identification><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measures.join("")}</part></score-partwise>`;
}
