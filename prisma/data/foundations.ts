/**
 * Bell Piano Foundations — DEMONSTRATION CONTENT ONLY.
 * Lesson topics follow the proposed 20-page outline. All exercises below are
 * simple original drills written for development and testing. Replace with
 * publisher-authorised Susan Staples Bell Music Company curriculum before launch.
 */
import type { Exercise } from "../../src/lib/musicxml";

export type DemoLesson = {
  number: number;
  slug: string;
  title: string;
  objective: string;
  description: string;
  tempo: number;
  instruction: {
    objectives: string[];
    skills: string[];
    fingering: string;
    practiceTechniques: string[];
    commonMistakes: string[];
    repetitions: string;
    completionCriteria: string;
  };
  exercise: Exercise;
};

const std = (extra: Partial<DemoLesson["instruction"]> = {}) => ({
  practiceTechniques: ["Practice slowly first, then gradually increase the tempo.", "Count out loud while you play.", "Record one attempt and listen back before trying again."],
  commonMistakes: ["Rushing the tempo.", "Looking down at your hands instead of the music."],
  repetitions: "Play the exercise 3–5 times, then record your best attempt.",
  completionCriteria: "You can play the exercise from start to finish at the recommended tempo without stopping.",
  ...extra,
});

export const foundationsLessons: DemoLesson[] = [
  {
    number: 1, slug: "welcome-to-the-piano", title: "Welcome to the Piano", tempo: 60,
    objective: "Keyboard orientation and posture",
    description: "Find your way around the keyboard, locate Middle C and set up a comfortable, balanced posture at the piano.",
    instruction: {
      objectives: ["Sit at the correct height and distance from the keyboard.", "Find the groups of two and three black keys.", "Locate Middle C."],
      skills: ["Posture", "Keyboard geography"],
      fingering: "Use finger 3 (the middle finger) of either hand to play each C.",
      ...std({ commonMistakes: ["Sitting too close to the keys.", "Letting the wrists drop below the keyboard."] }),
    },
    exercise: { title: "Finding C", tempo: 60, treble: "C4w | C5w | C4w | C4w" },
  },
  {
    number: 2, slug: "finger-numbers", title: "Finger Numbers", tempo: 60,
    objective: "Proper hand positioning",
    description: "Learn the finger numbers for each hand and place your right hand in a relaxed, curved C position.",
    instruction: {
      objectives: ["Know finger numbers 1–5 for both hands.", "Keep a rounded hand shape."],
      skills: ["Hand position", "Finger independence"],
      fingering: "Thumb is 1, pinky is 5 in both hands. Right hand starts with finger 1 on Middle C.",
      ...std({ commonMistakes: ["Flat, collapsed fingers.", "Thumb hanging off the edge of the keyboard."] }),
    },
    exercise: { title: "One Finger at a Time", tempo: 60, treble: "C4h@1 D4h@2 | E4h@3 F4h@4 | G4h@5 F4h@4 | E4h@3 D4h@2 | C4w@1" },
  },
  {
    number: 3, slug: "your-first-five-notes", title: "Your First Five Notes", tempo: 72,
    objective: "Basic note recognition",
    description: "Read and play C, D, E, F and G on the treble staff with your right hand in C position.",
    instruction: {
      objectives: ["Name the notes C–G on the treble staff.", "Play stepwise up and down the five-finger pattern."],
      skills: ["Note reading", "Stepwise motion"],
      fingering: "Right hand C position: C=1, D=2, E=3, F=4, G=5.",
      ...std(),
    },
    exercise: { title: "Five-Note Walk", tempo: 72, treble: "C4q@1 D4q E4q F4q | G4w@5 | G4q@5 F4q E4q D4q | C4w@1" },
  },
  {
    number: 4, slug: "understanding-rhythm", title: "Understanding Rhythm", tempo: 72,
    objective: "Beat and counting",
    description: "Feel a steady beat, count in 4/4 time and keep it even while you play.",
    instruction: {
      objectives: ["Count “1-2-3-4” evenly.", "Play exactly on the beat."],
      skills: ["Steady pulse", "Counting"],
      fingering: "Right hand C position.",
      ...std({ practiceTechniques: ["Tap the rhythm on the closed lid before playing.", "Turn on the metronome at 60 BPM.", "Count out loud."] }),
    },
    exercise: { title: "Steady Beat", tempo: 72, treble: "C4q C4q C4q C4q | E4q E4q E4q E4q | G4q G4q G4q G4q | C4w" },
  },
  {
    number: 5, slug: "quarter-and-half-notes", title: "Quarter and Half Notes", tempo: 76,
    objective: "Note duration",
    description: "Compare one-beat quarter notes with two-beat half notes.",
    instruction: {
      objectives: ["Hold half notes for their full two beats."],
      skills: ["Note values"],
      fingering: "Right hand C position.",
      ...std({ commonMistakes: ["Releasing half notes too early."] }),
    },
    exercise: { title: "Short and Long", tempo: 76, treble: "C4q D4q E4h | E4q F4q G4h | G4q F4q E4h | D4q D4q C4h" },
  },
  {
    number: 6, slug: "whole-notes-and-rests", title: "Whole Notes and Rests", tempo: 76,
    objective: "Timing and silence",
    description: "Hold four-beat whole notes and lift your hand for rests while still counting.",
    instruction: {
      objectives: ["Count through rests.", "Hold whole notes for four beats."],
      skills: ["Note values", "Rests"],
      fingering: "Right hand C position.",
      ...std({ commonMistakes: ["Skipping rests.", "Forgetting to count during silence."] }),
    },
    exercise: { title: "Sound and Silence", tempo: 76, treble: "E4w | Rq E4q Rh | G4w | Rh C4h" },
  },
  {
    number: 7, slug: "right-hand-practice", title: "Right-Hand Practice", tempo: 80,
    objective: "Melody development",
    description: "Combine steps and skips into a short right-hand melody.",
    instruction: {
      objectives: ["Play a melody with steps and skips.", "Shape the phrase musically."],
      skills: ["Melody", "Skips"],
      fingering: "Right hand C position; skips go from 1–3 and 3–5.",
      ...std(),
    },
    exercise: { title: "Morning Melody", tempo: 80, treble: "C4q E4q G4h | F4q E4q D4h | E4q G4q E4q C4q | D4w | C4q E4q G4h | F4q D4q C4h" },
  },
  {
    number: 8, slug: "left-hand-practice", title: "Left-Hand Practice", tempo: 72,
    objective: "Bass clef fundamentals",
    description: "Read the bass clef and play a five-finger pattern with your left hand.",
    instruction: {
      objectives: ["Name C–G in the bass clef.", "Play evenly with the left hand."],
      skills: ["Bass clef reading", "Left-hand control"],
      fingering: "Left hand C position: C=5, D=4, E=3, F=2, G=1.",
      ...std(),
    },
    exercise: { title: "Low Walk", tempo: 72, bass: "C3q@5 D3q E3q F3q | G3w@1 | G3q F3q E3q D3q | C3w@5" },
  },
  {
    number: 9, slug: "hands-together", title: "Hands Together", tempo: 66,
    objective: "Hand coordination",
    description: "Play a simple melody in the right hand over held notes in the left hand.",
    instruction: {
      objectives: ["Coordinate both hands on the same beat."],
      skills: ["Coordination", "Grand staff reading"],
      fingering: "RH C position, LH C position one octave lower.",
      ...std({ practiceTechniques: ["Practice each hand alone first.", "Put hands together very slowly.", "Use the metronome."] }),
    },
    exercise: { title: "Together", tempo: 66, treble: "C4q D4q E4q F4q | G4w | E4q D4q C4h", bass: "C3w | G2w | C3w" },
  },
  {
    number: 10, slug: "musical-dynamics", title: "Musical Dynamics", tempo: 80,
    objective: "Soft and loud playing",
    description: "Play the same pattern piano (soft) and forte (loud) and hear the difference.",
    instruction: {
      objectives: ["Control volume with arm weight.", "Recognise p, mf and f markings."],
      skills: ["Dynamics", "Tone control"],
      fingering: "Right hand C position.",
      ...std(),
    },
    exercise: { title: "Echoes", tempo: 80, treble: "!f C4q E4q G4h | !p C4q E4q G4h | !mf G4q F4q E4q D4q | !p C4w" },
  },
  {
    number: 11, slug: "legato-and-staccato", title: "Legato and Staccato", tempo: 84,
    objective: "Musical articulation",
    description: "Connect notes smoothly (legato) and then play them short and detached (staccato).",
    instruction: {
      objectives: ["Play smooth slurred groups.", "Play crisp staccato notes."],
      skills: ["Articulation"],
      fingering: "Right hand C position.",
      ...std(),
    },
    exercise: { title: "Smooth and Bouncy", tempo: 84, treble: "C4q( D4q E4q F4q) | G4h G4h | G4q' F4q' E4q' D4q' | C4w" },
  },
  {
    number: 12, slug: "c-major-scale", title: "C Major Scale", tempo: 72,
    objective: "Scale technique",
    description: "Play a one-octave C major scale using the thumb-under crossing.",
    instruction: {
      objectives: ["Cross the thumb under smoothly.", "Keep the scale even."],
      skills: ["Scales", "Thumb crossing"],
      fingering: "RH ascending 1-2-3-1-2-3-4-5; descending 5-4-3-2-1-3-2-1.",
      ...std({ commonMistakes: ["Twisting the wrist during the thumb crossing.", "Accenting the thumb note."] }),
    },
    exercise: { title: "C Major Scale", tempo: 72, treble: "C4q@1 D4q@2 E4q@3 F4q@1 | G4q@2 A4q@3 B4q@4 C5q@5 | C5q@5 B4q@4 A4q@3 G4q@2 | F4q@1 E4q@3 D4q@2 C4q@1" },
  },
  {
    number: 13, slug: "introduction-to-chords", title: "Introduction to Chords", tempo: 66,
    objective: "Basic harmony",
    description: "Play C, F and G chords in the left hand.",
    instruction: {
      objectives: ["Play three notes together evenly.", "Move between C, F and G chords."],
      skills: ["Chords", "Harmony"],
      fingering: "LH root-position C chord: 5-3-1.",
      ...std(),
    },
    exercise: { title: "Three Chords", tempo: 66, bass: "C3+E3+G3w | C3+F3+A3w | B2+D3+G3w | C3+E3+G3w" },
  },
  {
    number: 14, slug: "musical-phrasing", title: "Musical Phrasing", tempo: 76,
    objective: "Expressive interpretation",
    description: "Shape two short phrases like a question and an answer.",
    instruction: {
      objectives: ["Breathe between phrases.", "Grow toward the middle of each phrase."],
      skills: ["Phrasing"],
      fingering: "Right hand C position.",
      ...std(),
    },
    exercise: { title: "Question and Answer", tempo: 76, treble: "C4q( E4q G4q E4q | F4h D4h) | E4q( G4q F4q D4q | C4w)", bass: "C3w | G2w | C3h G2h | C3w" },
  },
  {
    number: 15, slug: "reading-the-grand-staff", title: "Reading the Grand Staff", tempo: 72,
    objective: "Sight-reading skills",
    description: "Follow notes that move between the treble and bass staves.",
    instruction: {
      objectives: ["Read both staves at once.", "Keep your eyes moving ahead."],
      skills: ["Sight-reading", "Grand staff"],
      fingering: "Both hands in C position.",
      ...std(),
    },
    exercise: { title: "Passing the Melody", tempo: 72, treble: "Rw | E4q F4q G4h | Rw | E4q D4q C4h", bass: "C3q D3q E3h | Rw | G3q F3q E3h | Rw" },
  },
  {
    number: 16, slug: "introduction-to-pedaling", title: "Introduction to Pedaling", tempo: 60,
    objective: "Sustain pedal technique",
    description: "Use the sustain pedal to connect chords, changing the pedal cleanly.",
    instruction: {
      objectives: ["Press and release the pedal with the heel on the floor.", "Change pedal with each new chord."],
      skills: ["Pedaling"],
      fingering: "LH chords as in Lesson 13.",
      ...std({ commonMistakes: ["Blurring chords by not lifting the pedal.", "Stomping the pedal."] }),
    },
    exercise: { title: "Ringing Chords", tempo: 60, treble: "E4w | F4w | D4w | E4w", bass: "*Ped C3+G3w | *Ped F3+A3w | *Ped G2+G3w | *Ped C3+G3w" },
  },
  {
    number: 17, slug: "hand-independence", title: "Hand Independence", tempo: 72,
    objective: "Coordination development",
    description: "Play moving quarter notes in one hand while the other holds longer notes.",
    instruction: {
      objectives: ["Keep each hand’s rhythm independent."],
      skills: ["Independence", "Coordination"],
      fingering: "Both hands in C position.",
      ...std(),
    },
    exercise: { title: "Two Voices", tempo: 72, treble: "C4q D4q E4q F4q | G4h G4h | E4w | D4q E4q C4h", bass: "C3w | G2q A2q B2q G2q | C3h G2h | G2h C3h" },
  },
  {
    number: 18, slug: "expressive-playing", title: "Expressive Playing", tempo: 68,
    objective: "Musical interpretation",
    description: "Combine dynamics, articulation and phrasing to tell a musical story.",
    instruction: {
      objectives: ["Use at least two dynamic levels.", "Shape phrases intentionally."],
      skills: ["Interpretation"],
      fingering: "Both hands in C position.",
      ...std(),
    },
    exercise: { title: "Evening Song", tempo: 68, treble: "!p E4q( F4q G4h) | !mf A4q( G4q F4q E4q) | !f D4q E4q F4q D4q | !p C4w", bass: "C3w | F3w | G2w | C3w" },
  },
  {
    number: 19, slug: "performance-preparation", title: "Performance Preparation", tempo: 76,
    objective: "Performance confidence",
    description: "Practise performing: starting confidently, recovering from slips and finishing strongly.",
    instruction: {
      objectives: ["Play without stopping, even after a mistake.", "Record a full run-through."],
      skills: ["Performance", "Recovery"],
      fingering: "Both hands in C position.",
      ...std({ practiceTechniques: ["Take a breath and count one silent measure before starting.", "Record three complete run-throughs.", "Listen back and pick your best."] }),
    },
    exercise: { title: "Stage Ready", tempo: 76, treble: "G4q E4q C4h | F4q D4q G4h | E4q' F4q' G4q' E4q' | C4w", bass: "C3w | G2w | C3h G2h | C3w" },
  },
  {
    number: 20, slug: "final-performance", title: "Final Performance", tempo: 80,
    objective: "Demonstration of learned skills",
    description: "Bring everything together in a short piece and submit your performance for review.",
    instruction: {
      objectives: ["Perform with steady rhythm, dynamics and articulation.", "Submit a recording to your teacher."],
      skills: ["Performance", "All Foundations skills"],
      fingering: "Both hands in C position; LH chords as in Lesson 13.",
      ...std({ completionCriteria: "Submit a complete, steady recording of the piece." }),
    },
    exercise: { title: "Foundations Finale", tempo: 80, treble: "!mf C4q( D4q E4q G4q | F4h E4h) | D4q' E4q' F4q' D4q' | E4w | !f G4q( F4q E4q D4q | C4h E4h) | !p D4q E4q D4q B3q | C4w", bass: "C3+E3+G3w | C3+F3+A3w | B2+D3+G3w | C3+E3+G3w | C3+E3+G3w | C3+F3+A3w | B2+D3+G3w | C3+E3+G3w" },
  },
];

export const libraryPlaybooks = [
  { slug: "foundations", title: "Bell Piano Foundations", level: 1, levelLabel: "Level 1 · Beginning students", description: "Keyboard fundamentals, rhythm, and basic notation.", coverColor: "#1f2a44" },
  { slug: "discovery", title: "Bell Piano Discovery", level: 2, levelLabel: "Level 2 · Developing students", description: "Scales, chords, coordination, and sight-reading.", coverColor: "#2f4a3a" },
  { slug: "mastery", title: "Bell Piano Mastery", level: 3, levelLabel: "Level 3 · Advanced students", description: "Advanced technique, interpretation, and repertoire.", coverColor: "#4a2f3a" },
  { slug: "performance", title: "Bell Piano Performance", level: 4, levelLabel: "Level 4 · Performance students", description: "Recital preparation and performance development.", coverColor: "#3a3350" },
];
