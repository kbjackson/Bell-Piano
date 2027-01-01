/**
 * Repertoire for Bell Piano Foundations: one piece per lesson title.
 *
 * Every tune is in the public domain in the United States (published before 1932)
 * except Lesson 1, which is an original written for this playbook. The engravings
 * and beginner arrangements are our own; no modern edition was copied. Sources
 * and the reason each piece was chosen: docs/SHEET_MUSIC_SOURCES.md.
 */
import type { Exercise } from "../../src/lib/musicxml";

export type Piece = Exercise & {
  lesson: number;
  /** Credit line printed on the sheet. */
  credit: string;
  /** Replaces the demo fingering note, where the piece needs different advice. */
  fingering?: string;
};

const ARR = "arr. Bell Piano Academy";
const TRAD = `Traditional, ${ARR}`;

export const foundationsPieces: Piece[] = [
  {
    lesson: 1, title: "Hello, Middle C", credit: "Bell Piano Academy", tempo: 60,
    treble: "C4w@3 | Rw | C5w@3 | Rw | C4h@3 C4h | Rw | C5h@3 C4h@3 | C4w",
    bass: "Rw | C3w@3 | Rw | C3w | Rw | C3h@3 C3h | Rw | C3w",
  },
  {
    lesson: 2, title: "Mary Had a Little Lamb", credit: TRAD, tempo: 60,
    treble:
      "E4q@3 D4q@2 C4q@1 D4q@2 | E4q@3 E4q@3 E4h@3 | D4q@2 D4q@2 D4h@2 | E4q@3 G4q@5 G4h@5 | E4q@3 D4q@2 C4q@1 D4q@2 | E4q@3 E4q@3 E4q@3 E4q@3 | D4q@2 D4q@2 E4q@3 D4q@2 | C4w@1",
  },
  {
    lesson: 3, title: "Lightly Row", credit: `German folk song, ${ARR}`, tempo: 72,
    treble:
      "G4q@5 E4q@3 E4h | F4q@4 D4q@2 D4h | C4q@1 D4q E4q F4q | G4q@5 G4q G4h | G4q E4q E4h | F4q D4q D4h | C4q@1 E4q@3 G4q@5 G4q | E4w@3 | " +
      "D4q@2 D4q D4q D4q | D4q E4q F4h | E4q@3 E4q E4q E4q | E4q F4q G4h | G4q@5 E4q E4h | F4q D4q D4h | C4q@1 E4q@3 G4q@5 G4q | C4w@1",
  },
  {
    lesson: 4, title: "Hot Cross Buns", credit: TRAD, tempo: 72,
    fingering: "Right hand C position: E=3, D=2, C=1.",
    treble: "E4h@3 D4h@2 | C4w@1 | E4h D4h | C4w | C4q@1 C4q C4q C4q | D4q@2 D4q D4q D4q | E4h@3 D4h@2 | C4w@1",
  },
  {
    lesson: 5, title: "Twinkle, Twinkle, Little Star", credit: `French melody (1761), ${ARR}`, tempo: 76,
    fingering: "Start with finger 1 on C and reach up so finger 4 plays G and finger 5 plays A. Follow the finger numbers where the hand moves.",
    treble:
      "C4q@1 C4q G4q@4 G4q | A4q@5 A4q G4h@4 | F4q@4 F4q E4q@3 E4q | D4q@2 D4q C4h@1 | " +
      "G4q@5 G4q F4q@4 F4q | E4q@3 E4q D4h@2 | G4q@5 G4q F4q@4 F4q | E4q@3 E4q D4h@2 | " +
      "C4q@1 C4q G4q@4 G4q | A4q@5 A4q G4h@4 | F4q@4 F4q E4q@3 E4q | D4q@2 D4q C4h@1",
  },
  {
    lesson: 6, title: "When the Saints Go Marching In", credit: `Traditional spiritual, ${ARR}`, tempo: 76,
    treble:
      "Rq C4q@1 E4q@3 F4q@4 | G4w@5 | Rq C4q@1 E4q F4q | G4w | Rq C4q@1 E4q F4q | G4h@5 E4h@3 | C4h@1 E4h@3 | D4w@2 | " +
      "Rq E4q@3 E4q D4q@2 | C4h.@1 C4q | E4h@3 G4q@5 G4q | F4w@4 | Rh E4q@3 F4q@4 | G4h@5 E4h@3 | C4h@1 D4h@2 | C4w@1",
  },
  {
    lesson: 7, title: "London Bridge", credit: TRAD, tempo: 80,
    fingering: "Start with finger 4 on G so finger 5 can reach A. The hand shifts down for the low notes; follow the finger numbers.",
    treble:
      "G4q@4 A4q@5 G4q@4 F4q@3 | E4q@2 F4q@3 G4h@4 | D4q@1 E4q@2 F4h@3 | E4q@2 F4q@3 G4h@4 | G4q@4 A4q@5 G4q@4 F4q@3 | E4q@2 F4q@3 G4h@4 | D4h@2 G4h@5 | E4q@3 C4h.@1",
  },
  {
    lesson: 8, title: "Go Tell Aunt Rhody", credit: `American folk song, ${ARR}`, tempo: 72,
    bass:
      "E3h@3 E3q D3q@4 | C3h@5 C3h | D3h@4 D3h | F3q@2 E3q@3 D3q@4 C3q@5 | G3h@1 G3q F3q@2 | E3h@3 E3h | D3q@4 C3q@5 D3q@4 E3q@3 | C3w@5",
  },
  {
    lesson: 9, title: "Au clair de la lune", credit: `French folk song, ${ARR}`, tempo: 66,
    fingering: "RH C position. LH C position one octave lower: C=5, E=3, G=1.",
    treble: "C4q@1 C4q C4q D4q@2 | E4h@3 D4h@2 | C4q@1 E4q@3 D4q@2 D4q | C4w@1 | C4q@1 C4q C4q D4q@2 | E4h@3 D4h@2 | C4q@1 E4q@3 D4q@2 D4q | C4w@1",
    bass: "C3w@5 | C3h@5 G3h@1 | C3h@5 G3h@1 | C3w@5 | E3w@3 | C3h@5 G3h@1 | C3h@5 G3h@1 | C3w@5",
  },
  {
    lesson: 10, title: "Surprise Symphony Theme", credit: `Joseph Haydn (1791), ${ARR}`, tempo: 80,
    fingering: "RH starts in C position and moves up in bar 7. LH thumb takes over the melody on B. Follow the finger numbers.",
    treble:
      "!p C4q@1 C4q E4q@3 E4q | G4q@5 G4q E4h@3 | F4q@4 F4q D4q@2 D4q | Rw | C4q@1 C4q E4q E4q | G4q@5 G4q E4h | C5q@5 C5q F#4q@2 F#4q | G4w@3 | " +
      "!pp C4q@1 C4q E4q E4q | G4q@5 G4q E4h | F4q@4 F4q D4q D4q | Rw | C4q@1 C4q E4q E4q | G4q@5 G4q E4h | C5q@5 C5q F#4q@2 F#4q | G4h@3 !ff G4+B4+D5h",
    bass:
      "Rw | Rw | Rw | B3q@1 B3q G3h@3 | Rw | Rw | Rw | Rw | Rw | Rw | Rw | B3q@1 B3q G3h@3 | Rw | Rw | Rw | Rh G2+D3+G3h",
  },
  {
    lesson: 11, title: "Skip to My Lou", credit: `American play-party song, ${ARR}`, tempo: 84,
    fingering: "RH C position. In bars 3 and 7 the thumb reaches down to B, or moves to C; follow the finger numbers.",
    treble:
      "!mf E4q@3' E4q' C4q@1' C4q' | E4q@3' E4q' G4h@5 | D4q@3' D4q' B3q@1' B3q' | D4q@3' D4q' F4h@5 | E4q@3' E4q' C4q@1' C4q' | E4q@3' E4q' G4h@5 | !p D4q@2( E4e F4e E4q D4q | C4h@1) C4h",
  },
  {
    lesson: 12, title: "C Major Scale", credit: `after C.-L. Hanon, The Virtuoso Pianist (1873), ${ARR}`, tempo: 72,
    fingering: "RH up 1-2-3-1-2-3-4-5, down 5-4-3-2-1-3-2-1. LH up 5-4-3-2-1-3-2-1, down 1-2-3-1-2-3-4-5.",
    treble:
      "C4q@1 D4q@2 E4q@3 F4q@1 | G4q@2 A4q@3 B4q@4 C5q@5 | C5q@5 B4q@4 A4q@3 G4q@2 | F4q@1 E4q@3 D4q@2 C4q@1 | Rw | Rw | Rw | Rw | C4w@1",
    bass:
      "Rw | Rw | Rw | Rw | C3q@5 D3q@4 E3q@3 F3q@2 | G3q@1 A3q@3 B3q@2 C4q@1 | C4q@1 B3q@2 A3q@3 G3q@1 | F3q@2 E3q@3 D3q@4 C3q@5 | C3w@5",
  },
  {
    lesson: 13, title: "Jingle Bells (Chorus)", credit: `James Pierpont (1857), ${ARR}`, tempo: 66,
    fingering: "RH C position. LH chords: C = 5-3-1, F = 5-2-1, G = 5-3-1.",
    treble:
      "E4q@3 E4q E4h | E4q E4q E4h | E4q@3 G4q@5 C4q.@1 D4e@2 | E4w@3 | F4q@4 F4q F4q. F4e | F4q E4q@3 E4q E4e E4e | E4q D4q@2 D4q E4q | D4h@2 G4h@5 | " +
      "E4q@3 E4q E4h | E4q E4q E4h | E4q@3 G4q@5 C4q.@1 D4e@2 | E4w@3 | F4q@4 F4q F4q. F4e | F4q E4q@3 E4q E4e E4e | G4q@5 G4q F4q@4 D4q@2 | C4w@1",
    bass:
      "C3+E3+G3w | C3+E3+G3w | C3+E3+G3w | C3+E3+G3w | C3+F3+A3w | C3+E3+G3w | B2+D3+G3w | B2+D3+G3w | " +
      "C3+E3+G3w | C3+E3+G3w | C3+E3+G3w | C3+E3+G3w | C3+F3+A3w | C3+E3+G3w | B2+D3+G3w | C3+E3+G3w",
  },
  {
    lesson: 14, title: "Long, Long Ago", credit: `Thomas Haynes Bayly (1830s), ${ARR}`, tempo: 76,
    fingering: "RH C position, with finger 5 reaching up to A. Lift gently at the end of each slur.",
    treble:
      "!p C4q@1( C4e D4e E4q@3 E4e F4e | G4q@4 A4e@5 G4e@4 E4h@3) | !mf G4q@5( F4e E4e D4h@2) | F4q@4( E4e D4e C4h@1) | " +
      "!p C4q@1( C4e D4e E4q@3 E4e F4e | G4q@4 A4e@5 G4e@4 E4h@3) | !mf G4q@5( F4e E4e D4h@2) | !p F4q@4( E4e D4e C4h@1)",
    bass: "C3w@5 | C3w | G3w@1 | G3h@1 C3h@5 | C3w | E3w@3 | G3w@1 | G3h@1 C3h@5",
  },
  {
    lesson: 15, title: "Frère Jacques", credit: `French round, ${ARR}`, tempo: 72,
    fingering: "Both hands start in C position. In bars 5 to 8 the hands shift; follow the finger numbers.",
    treble:
      "C4q@1 D4q E4q C4q | Rw | E4q@3 F4q G4h | Rw | G4e@4 A4e@5 G4e@4 F4e@3 E4q@2 C4q@1 | Rw | C4q@4 G3q@1 C4h@4 | Rw",
    bass:
      "Rw | C3q@5 D3q E3q C3q | Rw | E3q@3 F3q G3h | Rw | G3e@2 A3e@1 G3e@2 F3e@3 E3q@4 C3q@5 | Rw | C3q@2 G2q@5 C3h@2",
  },
  {
    lesson: 16, title: "Prelude in C (Opening)", credit: `J. S. Bach, BWV 846 (1722), ${ARR}`, tempo: 60,
    fingering: "LH plays the first two notes of each bar, RH the rest. Change the pedal on the first note of every bar and lift it on the last chord.",
    treble:
      "Rq G4e@1 C5e@2 E5e@4 G4e C5e E5e | Rq A4e@1 D5e@3 F5e@5 A4e D5e F5e | Rq G4e@1 D5e@4 F5e@5 G4e D5e F5e | Rq G4e@1 C5e@2 E5e@4 G4e C5e E5e | " +
      "Rq A4e@1 C5e@2 F5e@5 A4e C5e F5e | Rq A4e@1 C5e@2 F5e@5 A4e C5e F5e | Rq G4e@1 B4e@2 F5e@5 G4e B4e F5e | Rq G4e@1 C5e@2 E5e@4 G4e C5e E5e | G4+C5+E5w",
    bass:
      "*Ped C4e@5 E4e@3 Rq Rh | *Ped C4e D4e Rq Rh | *Ped B3e D4e Rq Rh | *Ped C4e E4e Rq Rh | *Ped E4e F4e Rq Rh | *Ped D4e F4e Rq Rh | *Ped G3e D4e Rq Rh | *Ped C4e E4e Rq Rh | C4w",
  },
  {
    lesson: 17, title: "Canon Theme", credit: `Johann Pachelbel (c. 1680), ${ARR}`, tempo: 72,
    fingering: "LH plays the same eight bass notes twice while the RH changes speed. Learn the LH pattern first. Follow the RH finger numbers where the hand moves.",
    treble:
      "E5h@5 D5h@4 | C5h@3 B4h@2 | A4h@1 G4h@1 | A4h@2 B4h@3 | C5q@1 E5q@3 G5q@5 F5q@4 | E5q@3 C5q@1 E5q@3 D5q@2 | C5q@3 A4q@1 C5q@2 G5q@5 | F5q@4 A5q@5 G5q@4 F5q@3 | E5w@2",
    bass: "C3h@1 G2h@4 | A2h@2 E2h@5 | F2h@4 C3h@1 | F2h@3 G2h@2 | C3h@1 G2h@4 | A2h@2 E2h@5 | F2h@4 C3h@1 | F2h@3 G2h@2 | C3w@1",
  },
  {
    lesson: 18, title: "Largo (New World Symphony)", credit: `Antonín Dvořák, Op. 95 (1893), ${ARR}`, tempo: 68,
    fingering: "RH C position. LH plays open fifths with fingers 5 and 1.",
    treble:
      "!p E4q.@3( G4e@5 G4h) | E4q.@3( D4e C4h) | !mf D4q@2( E4q G4q.@5 E4e | D4w) | !p E4q.@3( G4e@5 G4h) | E4q.@3( D4e C4h) | !mf D4q@2( E4q D4q. C4e | !p C4w)",
    bass: "C3+G3w | C3+G3w | G2+D3w | G2+D3w | C3+G3w | C3+G3w | G2+D3w | C3+G3w",
  },
  {
    lesson: 19, title: "Minuet in G", credit: `Christian Petzold, BWV Anh. 114 (1725), ${ARR}`, tempo: 76, time: [3, 4], keyFifths: 1,
    fingering: "RH starts with finger 5 on high D and thumb on G. Remember F sharp. Follow the finger numbers where the hand moves.",
    treble:
      "!mf D5q@5 G4e@1 A4e B4e C5e | D5q@5 G4q@1' G4q' | E5q@3 C5e@1 D5e E5e F#5e | G5q@5 G4q@1' G4q' | C5q@4 D5e@5 C5e B4e A4e | B4q@3 C5e@4 B4e A4e G4e | F#4q@2 G4e@1 A4e@2 B4e@3 G4e@1 | A4h.@2 | " +
      "!p D5q@5 G4e@1 A4e B4e C5e | D5q@5 G4q@1' G4q' | E5q@3 C5e@1 D5e E5e F#5e | G5q@5 G4q@1' G4q' | !mf C5q@4 D5e@5 C5e B4e A4e | B4q@3 C5e@4 B4e A4e G4e | A4q@2 B4e@3 A4e@2 G4e@1 F#4e@2 | G4h.@1",
    bass:
      "G3h@5 A3q@4 | B3h.@3 | C4h.@2 | B3h.@3 | A3h.@4 | G3h.@5 | D4q@1 B3q@2 G3q@4 | D4q@1 D3h@5 | " +
      "B3h@1 A3q@2 | G3q@3 B3q@1 G3q@3 | C4h.@1 | B3h.@2 | A3h@1 F#3q@3 | G3h@2 B3q@1 | C4q@2 D4q@1 D3q@5 | G3h.@2",
  },
  {
    lesson: 20, title: "Ode to Joy", credit: `Ludwig van Beethoven, Symphony No. 9 (1824), ${ARR}`, tempo: 80,
    fingering: "RH C position; the thumb reaches down to G in bar 12. LH chords as in Lesson 13.",
    treble:
      "!mf E4q@3( E4q F4q G4q | G4q F4q E4q D4q) | C4q@1( C4q D4q E4q | E4q. D4e D4h) | E4q@3( E4q F4q G4q | G4q F4q E4q D4q) | C4q@1( C4q D4q E4q | D4q. C4e C4h) | " +
      "!p D4q@2' D4q' E4q@3' C4q@1' | D4q@2' E4e F4e E4q' C4q' | D4q@2' E4e F4e E4q' D4q' | C4q@2 D4q@3 G3h@1 | " +
      "!f E4q@3( E4q F4q G4q | G4q F4q E4q D4q) | C4q@1( C4q D4q E4q | D4q. C4e C4h)",
    bass:
      "C3+E3+G3w | B2+D3+G3w | C3+E3+G3w | B2+D3+G3w | C3+E3+G3w | B2+D3+G3w | C3+E3+G3w | B2+D3+G3h C3+E3+G3h | " +
      "B2+D3+G3w | B2+D3+G3w | B2+D3+G3w | G2+D3w | C3+E3+G3w | B2+D3+G3w | C3+E3+G3w | B2+D3+G3h C3+E3+G3h",
  },
];
