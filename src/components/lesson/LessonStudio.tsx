"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { SheetViewer } from "./SheetViewer";
import { PianoCredit } from "./PlaySampleButton";
import { Recorder, type SavedRecording } from "./Recorder";
import { Metronome } from "./Metronome";
import { InstructionsModal, type Instruction } from "./InstructionsModal";
import { formatDuration } from "./recording";
import { BellMark } from "../BellLogo";

const STATUS_LABEL: Record<string, string> = {
  NOT_STARTED: "Not Started", IN_PROGRESS: "In Progress", PRACTICED: "Practiced", SUBMITTED_FOR_REVIEW: "Submitted for Review",
  TEACHER_REVIEW_REQUIRED: "Teacher Review Required", COMPLETED: "Completed", MASTERED: "Mastered",
};
const DONE = ["COMPLETED", "MASTERED"];

type Props = {
  canPractice: boolean;
  studentName: string;
  playbook: { slug: string; title: string; levelLabel: string };
  lesson: {
    id: string; number: number; title: string; objective: string; description: string; tempo: number | null;
    instruction: Instruction | null;
    sheets: { id: string; format: "PDF" | "SVG" | "PNG" | "MUSICXML"; title: string | null }[];
    referenceAudio: { id: string; title: string }[];
  };
  total: number;
  completedCount: number;
  initial: { status: string; notes: string; practiceSeconds: number };
  recordings: SavedRecording[];
  feedback: { id: string; body: string; teacher: string; createdAt: string; hasAudio?: boolean }[];
  consentNeeded?: boolean;
  prevNumber: number | null;
  nextNumber: number | null;
  allowPrint: boolean;
  copyright: string;
  enablePractice?: React.ReactNode;
  /** Curriculum preview: hide student navigation (draft editions have no public URL). */
  preview?: boolean;
};

async function post(body: object) {
  return fetch("/api/progress", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true });
}

export function LessonStudio(p: Props) {
  const [status, setStatus] = useState(p.initial.status);
  const [notes, setNotes] = useState(p.initial.notes);
  const [notesState, setNotesState] = useState<"" | "saving" | "saved">("");
  const [seconds, setSeconds] = useState(p.initial.practiceSeconds);
  const [zoom, setZoom] = useState(1);
  const [showInstr, setShowInstr] = useState(false);
  const [focus, setFocus] = useState(false);
  const [tab, setTab] = useState<"record" | "metronome" | "notes">("record");
  const root = useRef<HTMLDivElement>(null);
  const unsent = useRef(0);
  const wasDone = DONE.includes(p.initial.status);
  const completed = p.completedCount + (DONE.includes(status) ? 1 : 0) - (wasDone ? 1 : 0);
  const pct = Math.round((completed / p.total) * 100);

  // Mark opened (restores "resume" position) and show instructions on first visit.
  useEffect(() => {
    if (!p.canPractice) return;
    post({ action: "open", lessonId: p.lesson.id }).then((r) => r.ok && r.json()).then((d) => d && setStatus(d.status));
    if (p.initial.status === "NOT_STARTED") setShowInstr(true);
  }, [p.canPractice, p.lesson.id, p.initial.status]);

  // Practice timer: counts while the tab is visible; flushes every 30s and on leave.
  const flush = useCallback(() => {
    const s = Math.min(600, unsent.current);
    if (s > 0 && p.canPractice) {
      unsent.current -= s;
      post({ action: "time", lessonId: p.lesson.id, seconds: s });
    }
  }, [p.canPractice, p.lesson.id]);
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setSeconds((s) => s + 1);
      unsent.current++;
      if (unsent.current >= 30) flush();
    }, 1000);
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => { window.clearInterval(t); document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", flush); flush(); };
  }, [flush]);

  // Autosave notes
  useEffect(() => {
    if (!p.canPractice || notes === p.initial.notes) return;
    setNotesState("saving");
    const t = window.setTimeout(async () => {
      await post({ action: "notes", lessonId: p.lesson.id, notes });
      setNotesState("saved");
    }, 800);
    return () => window.clearTimeout(t);
  }, [notes, p.canPractice, p.lesson.id, p.initial.notes]);

  // Focus view (fullscreen) — sheet music and practice controls stay together.
  useEffect(() => {
    const h = () => setFocus(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);
  const toggleFocus = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (root.current?.requestFullscreen) await root.current.requestFullscreen().catch(() => setFocus((f) => !f));
    else setFocus((f) => !f);
  };

  const toggleComplete = async () => {
    const action = DONE.includes(status) || status === "TEACHER_REVIEW_REQUIRED" ? "uncomplete" : "complete";
    const r = await post({ action, lessonId: p.lesson.id });
    if (r.ok) setStatus((await r.json()).status);
  };
  const isDone = DONE.includes(status) || status === "TEACHER_REVIEW_REQUIRED";
  const base = `/playbooks/${p.playbook.slug}/lessons`;

  return (
    <div ref={root} className={`bg-ivory dark:bg-night ${focus ? "fixed inset-0 z-50 overflow-auto" : ""}`}>
      {/* Studio bar */}
      <div className="border-b border-ink/10 bg-white dark:border-white/10 dark:bg-night-soft">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
          {focus && <BellMark className="h-8 w-8" />}
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.18em] text-gold">{p.playbook.title} · {p.playbook.levelLabel}</p>
            <p className="text-xs text-ink/60 dark:text-gray-400">Lesson {p.lesson.number} of {p.total}</p>
            <h1 className="truncate font-serif text-2xl font-semibold sm:text-3xl">{p.lesson.title}</h1>
          </div>
          <div className="min-w-40 flex-1">
            <div className="h-2 rounded-full bg-ink/10 dark:bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Playbook progress">
              <div className="h-2 rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-xs text-ink/60 dark:text-gray-400">{completed} of {p.total} completed · <span className="font-medium">{STATUS_LABEL[status]}</span></p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-ink/5 px-3 py-1.5 text-xs tabular-nums dark:bg-white/10" title="Practice time on this lesson">⏱ {formatDuration(seconds)}</span>
            <button className="btn-gold" onClick={() => setShowInstr(true)}>Lesson instructions</button>
            <button className="btn-ghost" onClick={toggleFocus} aria-pressed={focus}>{focus ? "Exit focus view" : "Focus view"}</button>
            {focus && <span className="hidden text-sm sm:inline">{p.studentName}</span>}
          </div>
        </div>
      </div>

      {/* Main studio: sheet music + practice panel (side-by-side on landscape tablets and up) */}
      <div className="mx-auto grid max-w-[1600px] gap-4 p-3 sm:p-4 md:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <section className="card flex min-h-[60vh] flex-col overflow-hidden md:h-[calc(100vh-14rem)]" aria-label="Sheet music">
          <SheetViewer sheets={p.lesson.sheets} zoom={zoom} onZoom={setZoom} allowPrint={p.allowPrint} tempo={p.lesson.tempo} audioId={p.lesson.referenceAudio[0]?.id} />
        </section>

        <aside className="card flex flex-col overflow-hidden md:h-[calc(100vh-14rem)]" aria-label="Practice studio">
          <div className="border-b border-ink/10 px-4 pt-4 dark:border-white/10">
            <p className="font-serif text-xl font-semibold">Practice studio</p>
            <p className="mt-0.5 text-xs text-ink/60 dark:text-gray-400">{p.lesson.objective}{p.lesson.tempo ? ` · ♩ = ${p.lesson.tempo}` : ""}</p>
            <div className="mt-3 flex gap-1 text-sm" role="tablist">
              {(["record", "metronome", "notes"] as const).map((t) => (
                <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-t-lg px-3 py-2 capitalize ${tab === t ? "bg-ivory font-medium dark:bg-night" : "text-ink/60 dark:text-gray-400"}`}>
                  {t === "record" ? "Record" : t === "metronome" ? "Metronome" : "Notes & feedback"}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {/* Recorder stays mounted (hidden) so switching tabs never interrupts a recording */}
            <div hidden={tab !== "record"}>
              {p.consentNeeded && <p className="mb-3 rounded-xl bg-gold-soft/50 p-3 text-sm dark:bg-white/5">You can practice and listen back, but a parent or guardian needs to give consent before recordings can be saved or sent to your teacher.</p>}
              <Recorder lessonId={p.lesson.id} initial={p.recordings} enabled={p.canPractice} enablePractice={p.enablePractice} onStatus={(s) => setStatus((cur) => (cur === "NOT_STARTED" || cur === "IN_PROGRESS" || s === "SUBMITTED_FOR_REVIEW" && cur === "PRACTICED" ? s : cur))} />
              {p.lesson.referenceAudio.length > 0 && (
                <div className="mt-6">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink/60 dark:text-gray-400">Reference performance</p>
                  {p.lesson.referenceAudio.map((a) => <div key={a.id}><p className="text-sm">{a.title}</p><audio controls preload="none" src={`/api/reference/${a.id}`} className="w-full" /></div>)}
                </div>
              )}
            </div>
            <div hidden={tab !== "metronome"}><Metronome initialBpm={p.lesson.tempo ?? 72} /></div>
            <div hidden={tab !== "notes"} className="space-y-5">
              <label className="block text-sm">
                <span className="flex justify-between"><span className="font-medium">My practice notes</span><span className="text-xs text-ink/50">{notesState === "saving" ? "Saving…" : notesState === "saved" ? "Saved" : ""}</span></span>
                <textarea className="input mt-2 min-h-32" value={notes} onChange={(e) => setNotes(e.target.value)} disabled={!p.canPractice} placeholder="What went well? What will you work on next time?" />
              </label>
              <div>
                <p className="text-sm font-medium">Teacher feedback</p>
                {p.feedback.length === 0 ? (
                  <p className="mt-1 text-sm text-ink/50 dark:text-gray-500">No feedback yet. Submit a recording to get feedback from your teacher.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {p.feedback.map((f) => (
                      <li key={f.id} className="rounded-xl bg-gold-soft/40 p-3 text-sm dark:bg-white/5"><p>{f.body}</p>{f.hasAudio && <audio controls preload="none" src={`/api/feedback/${f.id}/audio`} className="mt-2 h-9 w-full" />}<p suppressHydrationWarning className="mt-1 text-xs text-ink/60 dark:text-gray-400">— {f.teacher}, {new Date(f.createdAt).toLocaleDateString()}</p></li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Lesson navigation */}
      {!p.preview && <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 pb-4 sm:px-6">
        {p.prevNumber ? <Link href={`${base}/${p.prevNumber}`} className="btn-ghost">← Previous</Link> : <Link href={`/playbooks/${p.playbook.slug}`} className="btn-ghost">← Playbook</Link>}
        {p.canPractice && (
          <button onClick={toggleComplete} className={isDone ? "btn-gold" : "btn-primary"} aria-pressed={isDone}>
            {status === "TEACHER_REVIEW_REQUIRED" ? "Awaiting teacher approval" : isDone ? "✓ Completed" : "Mark lesson as completed"}
          </button>
        )}
        {p.nextNumber ? <Link href={`${base}/${p.nextNumber}`} className="btn-ghost">Next lesson →</Link> : <Link href={`/playbooks/${p.playbook.slug}`} className="btn-ghost">Finish playbook →</Link>}
      </div>}
      {focus && <p className="pb-4 text-center text-xs text-ink/50 dark:text-gray-500">© {new Date().getFullYear()} Susan Staples Bell Music Company. All rights reserved.</p>}
      {!focus && <p className="px-4 text-center text-xs text-ink/50 dark:text-gray-500">{p.copyright}</p>}
      {p.lesson.sheets.some((s) => s.format === "MUSICXML") && <PianoCredit className="px-4 pb-4 text-center text-[11px] text-ink/50 dark:text-gray-500" />}

      <InstructionsModal open={showInstr} onClose={() => setShowInstr(false)} title={p.lesson.title} instruction={p.lesson.instruction} />
    </div>
  );
}
