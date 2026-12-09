import { describe, it, expect } from "vitest";
import { practiceStreak, badges } from "@/lib/stats";
import { can } from "@/lib/roles";
import { pickMimeType, formatDuration } from "@/components/lesson/recording";
import { rateLimit, _resetRateLimits } from "@/lib/rate-limit";

const d = (s: string) => new Date(s + "T12:00:00Z");

describe("practice streak", () => {
  const now = d("2026-12-09");
  it("counts consecutive days ending today", () => {
    expect(practiceStreak([d("2026-12-09"), d("2026-12-08"), d("2026-12-07"), d("2026-12-05")], now)).toBe(3);
  });
  it("keeps yesterday's streak alive before today's practice", () => {
    expect(practiceStreak([d("2026-12-08"), d("2026-12-07")], now)).toBe(2);
  });
  it("is zero when the streak is broken", () => {
    expect(practiceStreak([d("2026-12-06")], now)).toBe(0);
  });
  it("awards badges", () => {
    const b = badges({ completed: 20, recordings: 1, streak: 3, totalSeconds: 4000, total: 20 });
    expect(b.filter((x) => x.earned).map((x) => x.id)).toContain("graduate");
  });
});

describe("roles", () => {
  it("enforces permissions", () => {
    expect(can(["STUDENT"], "recording.review")).toBe(false);
    expect(can(["TEACHER"], "recording.review")).toBe(true);
    expect(can(["TEACHER"], "curriculum.manage")).toBe(false);
    expect(can([], "curriculum.manage", true)).toBe(true);
  });
});

describe("recording helpers", () => {
  it("picks first supported mime type", () => {
    expect(pickMimeType((t) => t === "audio/mp4")).toBe("audio/mp4");
    expect(pickMimeType(() => false)).toBeUndefined();
  });
  it("formats durations", () => {
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(3725)).toBe("1:02:05");
  });
});

describe("rate limiter", () => {
  it("blocks after the limit", () => {
    _resetRateLimits();
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 1000)).toBe(true);
    expect(rateLimit("k", 3, 1000)).toBe(false);
  });
});
