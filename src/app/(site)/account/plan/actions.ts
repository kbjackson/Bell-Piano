"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/context";
import { rateLimit } from "@/lib/rate-limit";
import { billingErrorMessage } from "@/lib/billing/errors";
import { canManageBilling, changePlan, currentSubscription } from "@/lib/billing/subscriptions";

const back = (key: "ok" | "error", msg: string): never => redirect(`/account/plan?${key}=${encodeURIComponent(msg)}`);

export async function changeMyPlan(formData: FormData) {
  const ctx = await requireContext();
  if (!(await canManageBilling(ctx))) back("error", "Only the account owner can change the plan.");
  if (!rateLimit(`planchange:${ctx.user.id}`, 5, 10 * 60 * 1000)) back("error", "Too many plan changes. Please try again in a few minutes.");
  const sub = await currentSubscription(ctx.tenant.id);
  if (!sub) return back("error", "This account has no subscription.");
  const tier = await db.planTier.findUnique({ where: { id: String(formData.get("tierId")) } });
  if (!tier) return back("error", "Choose a plan.");
  // The customer confirmed a specific preview; refuse if the plan changed underneath them.
  if (String(formData.get("fromTierId")) !== sub.tierId) return back("error", "Your plan changed in the meantime. Please review again.");
  let msg: string;
  try {
    const r = await changePlan({ sub, tier, annual: formData.get("interval") === "year", actorUserId: ctx.user.id, byAdmin: false });
    msg = `You're now on ${tier.name}. ${r.preview.note}`;
  } catch (e) {
    return back("error", billingErrorMessage(e));
  }
  back("ok", msg);
}
