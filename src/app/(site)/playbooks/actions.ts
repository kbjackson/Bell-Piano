"use server";
import { revalidatePath } from "next/cache";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

/**
 * Lets a teacher, studio admin or curriculum manager practice lessons themselves
 * (e.g. to try the recorder) by adding a personal student profile in their
 * current tenant. Stays inside the same tenant, so isolation is unchanged.
 */
export async function enablePersonalPractice(formData: FormData) {
  const ctx = await requireContext();
  if (!ctx.studentProfileId) {
    await db.$transaction([
      db.tenantMembership.upsert({
        where: { tenantId_userId_role: { tenantId: ctx.tenant.id, userId: ctx.user.id, role: "STUDENT" } },
        update: {},
        create: { tenantId: ctx.tenant.id, userId: ctx.user.id, role: "STUDENT" },
      }),
      db.studentProfile.upsert({
        where: { tenantId_userId: { tenantId: ctx.tenant.id, userId: ctx.user.id } },
        update: {},
        create: { tenantId: ctx.tenant.id, userId: ctx.user.id, displayName: ctx.user.name },
      }),
    ]);
    await audit({ action: "account.enable_practice", tenantId: ctx.tenant.id, actorUserId: ctx.user.id });
  }
  const back = String(formData.get("returnTo") ?? "/playbooks");
  revalidatePath(back.startsWith("/") && !back.startsWith("//") ? back : "/playbooks");
}
