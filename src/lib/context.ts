/**
 * Request context: who is signed in, which tenant they are acting in, and
 * their roles there. ALL tenant-scoped queries must use ctx.tenantId from here
 * (never a tenant id supplied by the client) so tenants stay isolated.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { auth } from "./auth";
import { db } from "./db";
import { HttpError } from "./errors";

export const TENANT_COOKIE = "bp_tenant";

export type Ctx = {
  user: { id: string; name: string; email: string; isSuperAdmin: boolean; avatarUpdatedAt: Date | null };
  tenant: { id: string; name: string; slug: string; kind: string; brandName: string | null; requireTeacherApproval: boolean };
  roles: Role[];
  tenants: { id: string; name: string }[];
  studentProfileId: string | null;
};

export async function getContext(): Promise<Ctx | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    include: { memberships: { include: { tenant: true } } },
  });
  if (!user || user.deletedAt) return null;

  const tenantsMap = new Map(user.memberships.map((m) => [m.tenantId, m.tenant]));
  const jar = await cookies();
  const wanted = jar.get(TENANT_COOKIE)?.value;
  const tenant =
    (wanted && tenantsMap.get(wanted)) ||
    (user.lastTenantId && tenantsMap.get(user.lastTenantId)) ||
    user.memberships[0]?.tenant;
  if (!tenant) return null;

  const roles = user.memberships.filter((m) => m.tenantId === tenant.id).map((m) => m.role);
  const sp = roles.includes("STUDENT")
    ? await db.studentProfile.findUnique({ where: { tenantId_userId: { tenantId: tenant.id, userId: user.id } }, select: { id: true } })
    : null;

  return {
    user: { id: user.id, name: user.name, email: user.email, isSuperAdmin: user.isSuperAdmin, avatarUpdatedAt: user.avatarKey ? user.avatarUpdatedAt : null },
    tenant: {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      kind: tenant.kind,
      brandName: tenant.brandName,
      requireTeacherApproval: tenant.requireTeacherApproval,
    },
    roles,
    tenants: [...tenantsMap.values()].map((t) => ({ id: t.id, name: t.name })),
    studentProfileId: sp?.id ?? null,
  };
}

export async function requireContext(): Promise<Ctx> {
  const ctx = await getContext();
  if (!ctx) redirect("/login");
  return ctx;
}

export { HttpError };

/** For route handlers: throws HttpError instead of redirecting. */
export async function apiContext(): Promise<Ctx> {
  const ctx = await getContext();
  if (!ctx) throw new HttpError(401, "Not signed in");
  return ctx;
}

export function apiError(e: unknown) {
  if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ error: "Server error" }, { status: 500 });
}
