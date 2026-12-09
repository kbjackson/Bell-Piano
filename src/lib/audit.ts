import type { Prisma } from "@prisma/client";
import { db } from "./db";

export async function audit(entry: {
  action: string;
  tenantId?: string | null;
  actorUserId?: string | null;
  targetType?: string;
  targetId?: string;
  ip?: string | null;
  metadata?: Prisma.InputJsonValue;
}) {
  try {
    await db.auditLog.create({ data: { ...entry } });
  } catch (e) {
    console.error("audit log failed", e);
  }
}
