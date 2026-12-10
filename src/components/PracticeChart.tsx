/** Simple accessible bar chart of daily practice minutes. */
export function PracticeChart({ daily, goal }: { daily: { date: string; minutes: number }[]; goal: number }) {
  const max = Math.max(goal, ...daily.map((d) => d.minutes), 1);
  return (
    <figure>
      <div className="flex h-32 items-end gap-[3px]" role="img" aria-label={`Daily practice minutes for the last ${daily.length} days`}>
        {daily.map((d) => (
          <div key={d.date} className="group relative flex-1" style={{ height: "100%" }}>
            <div className="absolute inset-x-0 bottom-0 rounded-t-sm bg-gold/80" style={{ height: `${(d.minutes / max) * 100}%`, minHeight: d.minutes ? 2 : 0 }} title={`${d.date}: ${d.minutes} min`} />
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-xs text-ink/50 dark:text-gray-500">
        <span>{daily[0]?.date}</span>
        <span>Daily goal: {goal} min</span>
        <span>{daily.at(-1)?.date}</span>
      </figcaption>
    </figure>
  );
}
