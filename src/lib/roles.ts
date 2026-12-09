import type { Role } from "@prisma/client";

export const ROLE_LABEL: Record<Role | "SUPER_ADMIN", string> = {
  SUPER_ADMIN: "Platform Super Administrator",
  SCHOOL_ADMIN: "Studio Administrator",
  TEACHER: "Music Teacher",
  STUDENT: "Student",
  GUARDIAN: "Parent or Guardian",
  CONTENT_MANAGER: "Curriculum Manager",
};

/** Which roles may perform which action. Checked server-side on every request. */
export const PERMISSIONS = {
  "lesson.practice": ["STUDENT"],
  "recording.review": ["TEACHER", "SCHOOL_ADMIN"],
  "progress.view_students": ["TEACHER", "SCHOOL_ADMIN", "GUARDIAN"],
  "tenant.manage": ["SCHOOL_ADMIN"],
  "curriculum.manage": ["CONTENT_MANAGER"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(roles: Role[], perm: Permission, isSuperAdmin = false): boolean {
  if (isSuperAdmin) return true;
  return roles.some((r) => (PERMISSIONS[perm] as readonly Role[]).includes(r));
}
