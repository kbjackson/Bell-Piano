import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiContext, apiError, HttpError, TENANT_COOKIE } from "@/lib/context";

export async function POST(req: Request) {
  try {
    const ctx = await apiContext();
    const { tenantId } = z.object({ tenantId: z.string() }).parse(await req.json());
    if (!ctx.tenants.some((t) => t.id === tenantId)) throw new HttpError(403, "Forbidden");
    (await cookies()).set(TENANT_COOKIE, tenantId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
    await db.user.update({ where: { id: ctx.user.id }, data: { lastTenantId: tenantId } });
    return Response.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
