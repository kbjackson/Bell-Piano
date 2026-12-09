import type { LessonStatus } from "@prisma/client";

const RANK: Record<LessonStatus, number> = {
  NOT_STARTED: 0,
  IN_PROGRESS: 1,
  PRACTICED: 2,
  SUBMITTED_FOR_REVIEW: 3,
  TEACHER_REVIEW_REQUIRED: 4,
  COMPLETED: 5,
  MASTERED: 6,
};

/** Only ever move a lesson "forward" for automatic events (open, record, submit). */
export function advance(current: LessonStatus | undefined, next: LessonStatus): LessonStatus {
  const cur = current ?? "NOT_STARTED";
  return RANK[next] > RANK[cur] ? next : cur;
}

/** Status after the student presses "Mark as Completed". */
export function completionStatus(requireTeacherApproval: boolean): LessonStatus {
  return requireTeacherApproval ? "TEACHER_REVIEW_REQUIRED" : "COMPLETED";
}

export const MAX_RECORDING_BYTES = 50 * 1024 * 1024;
const AUDIO_TYPES = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/x-m4a", "audio/aac"];

export function validateRecordingUpload(mime: string, size: number): string | null {
  const base = mime.split(";")[0].trim().toLowerCase();
  if (!AUDIO_TYPES.includes(base)) return "Unsupported audio format";
  if (size <= 0) return "Empty recording";
  if (size > MAX_RECORDING_BYTES) return "Recording is too large";
  return null;
}

export function extensionFor(mime: string) {
  const base = mime.split(";")[0].trim().toLowerCase();
  return ({ "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac", "audio/mpeg": "mp3", "audio/wav": "wav" } as Record<string, string>)[base] ?? "bin";
}

/** Recording object keys are namespaced by tenant so storage stays partitioned. */
export function recordingKey(tenantId: string, studentProfileId: string, lessonId: string, id: string, mime: string) {
  return `tenants/${tenantId}/recordings/${studentProfileId}/${lessonId}/${id}.${extensionFor(mime)}`;
}
