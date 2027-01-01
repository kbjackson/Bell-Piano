import { describe, it, expect } from "vitest";
import { parseToken, parseVoice, measureTicks, toMusicXml, beams } from "@/lib/musicxml";
import { foundationsLessons } from "../prisma/data/foundations";
import { foundationsPieces } from "../prisma/data/foundations-pieces";

describe("musicxml generator", () => {
  it("parses pitch, duration, fingering and articulation", () => {
    const n = parseToken("F#4q@3'");
    expect(n.pitches).toEqual([{ step: "F", alter: 1, octave: 4 }]);
    expect(n.ticks).toBe(4);
    expect(n.fingering).toBe("3");
    expect(n.staccato).toBe(true);
  });
  it("parses chords, rests and dotted notes", () => {
    expect(parseToken("C3+E3+G3w").pitches).toHaveLength(3);
    expect(parseToken("Rh").pitches).toHaveLength(0);
    expect(parseToken("C4h.").ticks).toBe(12);
  });
  it("attaches dynamics to the following note", () => {
    const [m] = parseVoice("!p C4q D4q E4h");
    expect(m[0].dynamic).toBe("p");
    expect(m[1].dynamic).toBeUndefined();
    expect(measureTicks(m)).toBe(16);
  });
  it("rejects measures with the wrong length", () => {
    expect(() => toMusicXml({ title: "bad", treble: "C4q D4q" })).toThrow(/wrong length/);
  });
  it("renders a grand staff", () => {
    const xml = toMusicXml({ title: "t", treble: "C4w", bass: "C3w" });
    expect(xml).toContain("<staves>2</staves>");
    expect(xml).toContain("<backup>");
  });
  it("all 20 demo lessons generate valid MusicXML", () => {
    expect(foundationsLessons).toHaveLength(20);
    for (const l of foundationsLessons) expect(() => toMusicXml(l.exercise)).not.toThrow();
    expect(new Set(foundationsLessons.map((l) => l.slug)).size).toBe(20);
  });
  it("prints accidentals only where the key signature does not cover them", () => {
    expect(toMusicXml({ title: "t", treble: "F#4w" })).toContain("<accidental>sharp</accidental>");
    expect(toMusicXml({ title: "t", keyFifths: 1, treble: "F#4w" })).not.toContain("<accidental>");
    expect(toMusicXml({ title: "t", keyFifths: 1, treble: "F4w" })).toContain("<accidental>natural</accidental>");
    expect(toMusicXml({ title: "t", keyFifths: -1, treble: "Bb4w" })).not.toContain("<accidental>");
  });
  it("beams eighth notes within a group", () => {
    const [m] = parseVoice("Rq C4e D4e E4e F4e G4e A4e");
    expect(beams(m, 8)).toEqual([undefined, "begin", "end", "begin", "continue", "continue", "end"]);
  });
  it("has one valid piece for each of the 20 lessons", () => {
    expect(foundationsPieces.map((p) => p.lesson)).toEqual(foundationsLessons.map((l) => l.number));
    for (const p of foundationsPieces) {
      expect(() => toMusicXml(p, p.credit)).not.toThrow();
      if (p.treble && p.bass) expect(parseVoice(p.treble)).toHaveLength(parseVoice(p.bass).length);
      for (const v of [p.treble, p.bass]) {
        if (!v) continue;
        // Every slur that opens also closes.
        const slurs = parseVoice(v).flat().map((n) => n.slur).filter(Boolean);
        expect(slurs.length % 2).toBe(0);
        slurs.forEach((s, i) => expect(s).toBe(i % 2 ? "stop" : "start"));
      }
    }
  });
});
