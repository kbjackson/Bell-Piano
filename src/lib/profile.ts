/**
 * User profile helpers: expertise / credential labels, photo validation,
 * age + parental approval, and form validation for the profile and billing tabs.
 * Pure functions (no DB) so they can be unit tested.
 */
import { z } from "zod";
import type { CredentialKind, ExpertiseLevel } from "@prisma/client";

export const EXPERTISE_LEVELS: { value: ExpertiseLevel; label: string; hint: string }[] = [
  { value: "BEGINNER", label: "Beginner", hint: "New to piano or just starting out" },
  { value: "EARLY_INTERMEDIATE", label: "Early intermediate", hint: "Reads simple pieces, both hands together" },
  { value: "INTERMEDIATE", label: "Intermediate", hint: "Comfortable with scales, chords and classical or popular repertoire" },
  { value: "ADVANCED", label: "Advanced", hint: "Performs demanding repertoire" },
  { value: "PROFESSIONAL", label: "Professional / teacher", hint: "Teaches or performs professionally" },
];

export const EXPERTISE_LABEL = Object.fromEntries(EXPERTISE_LEVELS.map((l) => [l.value, l.label])) as Record<ExpertiseLevel, string>;

export const CREDENTIAL_KINDS: { value: CredentialKind; label: string }[] = [
  { value: "CERTIFICATION", label: "Certification" },
  { value: "DEGREE", label: "Degree" },
  { value: "DIPLOMA", label: "Diploma" },
  { value: "COURSEWORK", label: "Higher-learning study" },
];

export const CREDENTIAL_LABEL = Object.fromEntries(CREDENTIAL_KINDS.map((k) => [k.value, k.label])) as Record<CredentialKind, string>;

export const MAX_CREDENTIALS = 20;

/** "December 15, 2026" (UTC, so dates don't shift by time zone). */
export const fmtDate = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

// ---------- Profile photo ----------

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export type AvatarMime = "image/jpeg" | "image/png" | "image/webp";
export const AVATAR_EXT: Record<AvatarMime, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Identify a photo by its bytes (never the file name or browser type). SVG and GIF are refused. */
export function sniffAvatar(buf: Buffer): AvatarMime | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).map((p) => p[0]!.toUpperCase()).slice(0, 2).join("") || "?";
}

/** URL of a user's photo; the version busts browser caches after a change. */
export function avatarUrl(userId: string, updatedAt: Date | null | undefined) {
  return updatedAt ? `/api/avatar/${userId}?v=${updatedAt.getTime()}` : null;
}

// ---------- Age & parental approval ----------

/** Whole years between a date of birth and `now` (UTC dates). */
export function ageOn(dob: Date, now = new Date()) {
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

/**
 * A user is treated as a minor when their date of birth says they are under 18,
 * or a teacher marked one of their student profiles as under 13.
 */
export function isUnder18(input: { dateOfBirth: Date | null; anyMinorProfile: boolean }, now = new Date()) {
  if (input.anyMinorProfile) return true;
  return !!input.dateOfBirth && ageOn(input.dateOfBirth, now) < 18;
}

export type ApprovalState = { status: "approved" | "pending" | "no_guardian"; approvedAt: Date | null };

/** Overall parental approval from the guardian links (and a teacher-recorded offline consent). */
export function parentalApproval(guardians: { consentGivenAt: Date | null }[], recordedConsent: Date | null): ApprovalState {
  const dates = [...guardians.map((g) => g.consentGivenAt), recordedConsent].filter((d): d is Date => !!d);
  if (dates.length) return { status: "approved", approvedAt: new Date(Math.min(...dates.map((d) => d.getTime()))) };
  return { status: guardians.length ? "pending" : "no_guardian", approvedAt: null };
}

// ---------- Form validation ----------

const opt = (max: number) =>
  z.preprocess((v) => (typeof v === "string" ? v.trim() : v), z.string().max(max).optional().transform((v) => v || null));

export const profileSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name.").max(80),
  headline: opt(120),
  bio: opt(2000),
  expertiseLevel: z.preprocess((v) => v || null, z.enum(["BEGINNER", "EARLY_INTERMEDIATE", "INTERMEDIATE", "ADVANCED", "PROFESSIONAL"]).nullable()),
  dateOfBirth: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? v.trim() : null),
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date of birth as YYYY-MM-DD.")
      .transform((s) => new Date(s + "T00:00:00Z"))
      .refine((d) => !isNaN(d.getTime()), "Enter a real date of birth.")
      .refine((d) => d < new Date() && d.getUTCFullYear() >= 1900, "Enter a real date of birth.")
      .nullable(),
  ),
});

export const credentialSchema = z.object({
  kind: z.enum(["CERTIFICATION", "DEGREE", "DIPLOMA", "COURSEWORK"]),
  title: z.string().trim().min(1, "Enter the certification, degree or course name.").max(160),
  institution: opt(160),
  year: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? Number(v) : null),
    z.number().int("Enter a 4-digit year.").min(1900, "Enter a 4-digit year.").max(new Date().getUTCFullYear() + 6, "Enter a 4-digit year.").nullable(),
  ),
});

export const billingProfileSchema = z.object({
  billingName: opt(120),
  billingEmail: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.email("Enter a valid billing email.").max(200).nullable()),
  phone: opt(40),
  addressLine1: opt(160),
  addressLine2: opt(160),
  city: opt(80),
  region: opt(80),
  postalCode: opt(20),
  country: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().toUpperCase() : "US"), z.string().regex(/^[A-Z]{2}$/, "Use a 2-letter country code, e.g. US.")),
  taxId: opt(40),
});

export const COUNTRIES: [string, string][] = [
  ["US", "United States"],
  ["CA", "Canada"],
  ["GB", "United Kingdom"],
  ["AU", "Australia"],
  ["NZ", "New Zealand"],
  ["IE", "Ireland"],
];

export function describeCard(p: { cardBrand: string | null; cardLast4: string | null; cardExpMonth: number | null; cardExpYear: number | null }) {
  if (!p.cardLast4) return null;
  const brand = p.cardBrand ? p.cardBrand.charAt(0).toUpperCase() + p.cardBrand.slice(1) : "Card";
  const exp = p.cardExpMonth && p.cardExpYear ? ` · expires ${String(p.cardExpMonth).padStart(2, "0")}/${String(p.cardExpYear).slice(-2)}` : "";
  return `${brand} ending in ${p.cardLast4}${exp}`;
}
