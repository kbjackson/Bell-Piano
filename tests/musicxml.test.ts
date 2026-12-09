import { describe, it, expect } from "vitest";
import { parseToken, parseVoice, measureTicks, toMusicXml } from "@/lib/musicxml";
import { foundationsLessons } from "../prisma/data/foundations";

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
});
