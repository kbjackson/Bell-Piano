"use client";
import { useEffect, useRef } from "react";

export type Instruction = {
  objectives: string[];
  skills: string[];
  tempoNote: string | null;
  fingering: string | null;
  practiceTechniques: string[];
  commonMistakes: string[];
  repetitions: string | null;
  completionCriteria: string | null;
  videoUrl: string | null;
  demoAudioUrl: string | null;
};

/** Non-destructive overlay: the lesson (and any recording in progress) keeps running underneath. */
export function InstructionsModal({ open, onClose, title, instruction }: { open: boolean; onClose: () => void; title: string; instruction: Instruction | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const Section = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <section className="py-3">
      <h3 className="label">{label}</h3>
      <div className="mt-1.5 text-sm leading-relaxed">{children}</div>
    </section>
  );
  const List = ({ items }: { items: string[] }) => <ul className="list-disc space-y-1 pl-5">{items.map((i) => <li key={i}>{i}</li>)}</ul>;

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} className="m-auto w-[min(680px,94vw)] rounded-2xl p-0 text-ink shadow-2xl backdrop:bg-ink/50 backdrop:backdrop-blur-sm dark:bg-night-soft dark:text-gray-100">
      <div className="flex items-start justify-between gap-4 border-b border-ink/10 p-6 dark:border-white/10">
        <div>
          <p className="label">Lesson instructions</p>
          <h2 className="mt-1 font-serif text-3xl font-semibold">{title}</h2>
        </div>
        <button onClick={onClose} className="rounded-full p-2 text-xl leading-none hover:bg-ink/5 dark:hover:bg-white/10" aria-label="Close instructions">×</button>
      </div>
      <div className="max-h-[65vh] divide-y divide-ink/10 overflow-y-auto px-6 dark:divide-white/10">
        {!instruction ? (
          <p className="py-6 text-sm">Instructions for this lesson are coming soon.</p>
        ) : (
          <>
            <Section label="Lesson objectives"><List items={instruction.objectives} /></Section>
            <Section label="Skills being developed">{instruction.skills.join(" · ")}</Section>
            {instruction.tempoNote && <Section label="Recommended tempo">{instruction.tempoNote}</Section>}
            {instruction.fingering && <Section label="Fingering">{instruction.fingering}</Section>}
            <Section label="Practice techniques"><List items={instruction.practiceTechniques} /></Section>
            <Section label="Common mistakes to avoid"><List items={instruction.commonMistakes} /></Section>
            {instruction.repetitions && <Section label="Suggested repetitions">{instruction.repetitions}</Section>}
            {instruction.completionCriteria && <Section label="When you’re finished">{instruction.completionCriteria}</Section>}
            {instruction.videoUrl && (
              <Section label="Instructional video">
                <div className="aspect-video overflow-hidden rounded-xl bg-black"><iframe src={instruction.videoUrl} title="Instructional video" className="h-full w-full" allow="fullscreen; picture-in-picture" /></div>
              </Section>
            )}
            {instruction.demoAudioUrl && <Section label="Demonstration audio"><audio controls src={instruction.demoAudioUrl} className="w-full" /></Section>}
          </>
        )}
      </div>
      <div className="border-t border-ink/10 p-4 text-right dark:border-white/10">
        <button className="btn-primary" onClick={onClose}>Back to my lesson</button>
      </div>
    </dialog>
  );
}
