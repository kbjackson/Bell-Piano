// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { performScore } from "@/lib/score-playback";
import { toMusicXml } from "@/lib/musicxml";
import { foundationsPieces } from "../prisma/data/foundations-pieces";
import { foundationsLessons } from "../prisma/data/foundations";

const play = (xml: string, tempo?: number) => performScore(new DOMParser().parseFromString(xml, "application/xml"), tempo);
const score = (measures: string) => `<score-partwise><part id="P1">${measures}</part></score-partwise>`;
const note = (step: string, dur: number, extra = "") => `<note>${extra}<pitch><step>${step}</step><octave>4</octave></pitch><duration>${dur}</duration></note>`;
const ATTR = "<attributes><divisions>1</divisions></attributes>";

describe("performScore", () => {
  it("plays both hands together at the written tempo", () => {
    const r = play(toMusicXml({ title: "t", tempo: 60, treble: "C4q Rq F#4+A4h", bass: "Bb2w" }));
    expect(r.duration).toBe(4);
    expect(r.notes.map((n) => [n.time, n.midi])).toEqual([[0, 46], [0, 60], [2, 66], [2, 69]]);
  });

  it("applies dynamics to both hands, staccato and pedal", () => {
    const r = play(toMusicXml({ title: "t", tempo: 60, treble: "!p C4q' D4q !f E4h", bass: "C3h C3h" }));
    const at = (t: number) => r.notes.filter((n) => n.time === t);
    expect(at(0).every((n) => n.velocity < 0.5)).toBe(true);
    expect(at(2)).toHaveLength(2);
    expect(at(2).every((n) => n.velocity > 0.8)).toBe(true);
    expect(at(0).find((n) => n.midi === 60)!.duration).toBeCloseTo(0.5);
    const ped = play(toMusicXml({ title: "t", tempo: 60, treble: "*Ped C4q D4q *Up E4h" }));
    expect(ped.notes[0].duration).toBeCloseTo(2);
  });

  it("joins tied notes and uses the lesson tempo when the score has none", () => {
    const r = play(score(`<measure>${ATTR}${note("C", 4).replace("</note>", '<tie type="start"/></note>')}</measure><measure>${note("C", 4).replace("</note>", '<tie type="stop"/></note>')}</measure>`), 120);
    expect(r.notes).toHaveLength(1);
    expect(r.notes[0].duration).toBeCloseTo(3.88);
    expect(r.duration).toBe(4);
  });

  it("writes out repeats with first and second endings", () => {
    const end = (n: number, repeat = "") => [`<barline location="left"><ending number="${n}" type="start"/></barline>`, `<barline location="right"><ending number="${n}" type="stop"/>${repeat}</barline>`];
    const [a1, b1] = end(1, '<repeat direction="backward"/>');
    const [a2, b2] = end(2);
    const r = play(score(`<measure>${ATTR}${note("C", 4)}</measure><measure>${a1}${note("D", 4)}${b1}</measure><measure>${a2}${note("E", 4)}${b2}</measure><measure>${note("F", 4)}</measure>`), 60);
    expect(r.notes.map((n) => n.midi)).toEqual([60, 62, 60, 64, 65]);
  });

  it("rejects a score with nothing to play", () => {
    expect(() => play(score(`<measure>${ATTR}</measure>`))).toThrow(/no notes/);
  });

  it("plays every Foundations page", () => {
    const pages = [...foundationsPieces, ...foundationsLessons.map((l) => l.exercise)];
    for (const p of pages) {
      const r = play(toMusicXml(p));
      expect(r.duration, p.title).toBeGreaterThan(5);
      expect(r.notes.every((n) => n.midi >= 24 && n.midi <= 96 && n.duration > 0), p.title).toBe(true);
    }
  });
});
