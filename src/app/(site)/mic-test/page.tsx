import { MicTest } from "@/components/MicTest";
export const metadata = { title: "Microphone setup" };
export default function Page() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <p className="label">Before you practice</p>
      <h1 className="mt-2 font-serif text-4xl font-semibold">Microphone setup &amp; recording test</h1>
      <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-ink/70 dark:text-gray-300">
        <li>Place your tablet or laptop on the music stand, about an arm’s length from the keys.</li>
        <li>Press <strong>Enable microphone</strong> and allow access when your browser asks.</li>
        <li>Play a few notes. The level bar should move into the green but not turn red.</li>
        <li>Record a 5-second test and listen back. Nothing from this test is uploaded.</li>
      </ol>
      <div className="card mt-8 p-6"><MicTest /></div>
    </div>
  );
}
