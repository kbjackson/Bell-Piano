/** Consecutive-day practice streak ending today (or yesterday, so it isn't lost before today's practice). */
export function practiceStreak(days: Date[], now = new Date()): number {
  const keys = new Set(days.map((d) => d.toISOString().slice(0, 10)));
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (!keys.has(day.toISOString().slice(0, 10))) day.setUTCDate(day.getUTCDate() - 1);
  let streak = 0;
  while (keys.has(day.toISOString().slice(0, 10))) {
    streak++;
    day.setUTCDate(day.getUTCDate() - 1);
  }
  return streak;
}

export type Badge = { id: string; label: string; earned: boolean; hint: string };

export function badges(input: { completed: number; recordings: number; streak: number; totalSeconds: number; total: number }): Badge[] {
  return [
    { id: "first-note", label: "First Note", earned: input.completed >= 1, hint: "Complete your first lesson" },
    { id: "first-take", label: "First Take", earned: input.recordings >= 1, hint: "Save your first recording" },
    { id: "streak-3", label: "3-Day Streak", earned: input.streak >= 3, hint: "Practice 3 days in a row" },
    { id: "streak-7", label: "Week of Music", earned: input.streak >= 7, hint: "Practice 7 days in a row" },
    { id: "hour", label: "Hour of Practice", earned: input.totalSeconds >= 3600, hint: "Practice for one hour in total" },
    { id: "halfway", label: "Halfway There", earned: input.total > 0 && input.completed >= input.total / 2, hint: "Complete half of a playbook" },
    { id: "graduate", label: "Foundations Graduate", earned: input.total > 0 && input.completed >= input.total, hint: "Complete every lesson in a playbook" },
  ];
}
