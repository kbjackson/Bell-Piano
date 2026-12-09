import { describe, it, expect } from "vitest";
import { advance, completionStatus, validateRecordingUpload, recordingKey, MAX_RECORDING_BYTES } from "@/lib/progress";
import { isUnlocked, completionPct } from "@/lib/curriculum";

describe("lesson status", () => {
  it("only moves forward on automatic events", () => {
    expect(advance(undefined, "IN_PROGRESS")).toBe("IN_PROGRESS");
    expect(advance("COMPLETED", "PRACTICED")).toBe("COMPLETED");
    expect(advance("PRACTICED", "SUBMITTED_FOR_REVIEW")).toBe("SUBMITTED_FOR_REVIEW");
  });
  it("respects teacher-approval setting", () => {
    expect(completionStatus(false)).toBe("COMPLETED");
    expect(completionStatus(true)).toBe("TEACHER_REVIEW_REQUIRED");
  });
  it("unlocks sequentially", () => {
    const m = new Map([["a", "PRACTICED" as const]]);
    expect(isUnlocked({ prerequisiteLessonId: null }, m, true)).toBe(true);
    expect(isUnlocked({ prerequisiteLessonId: "a" }, m, true)).toBe(true);
    expect(isUnlocked({ prerequisiteLessonId: "b" }, m, true)).toBe(false);
    expect(isUnlocked({ prerequisiteLessonId: "b" }, m, false)).toBe(true);
  });
  it("computes completion percentage", () => {
    expect(completionPct(["COMPLETED", "MASTERED", "PRACTICED"], 20)).toBe(10);
    expect(completionPct([], 0)).toBe(0);
  });
});

describe("recording uploads", () => {
  it("validates type and size", () => {
    expect(validateRecordingUpload("audio/webm;codecs=opus", 1000)).toBeNull();
    expect(validateRecordingUpload("audio/mp4", 1000)).toBeNull();
    expect(validateRecordingUpload("text/html", 1000)).toMatch(/Unsupported/);
    expect(validateRecordingUpload("audio/webm", 0)).toMatch(/Empty/);
    expect(validateRecordingUpload("audio/webm", MAX_RECORDING_BYTES + 1)).toMatch(/too large/);
  });
  it("namespaces storage keys by tenant", () => {
    expect(recordingKey("t1", "s1", "l1", "r1", "audio/webm;codecs=opus")).toBe("tenants/t1/recordings/s1/l1/r1.webm");
  });
});
