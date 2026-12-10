import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import Link from "next/link";
import { canManageBilling, currentSubscription, describeState } from "@/lib/billing/subscriptions";

export const metadata = { title: "My account" };

const schema = z
  .object({ current: z.string().min(1), next: z.string().min(10, "Use at least 10 characters."), confirm: z.string() })
  .refine((v) => v.next === v.confirm, { message: "The new passwords don't match." });

export default async function Account({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const { error, ok } = await searchParams;
  const billing = (await canManageBilling(ctx)) ? await currentSubscription(ctx.tenant.id) : null;

  async function changePassword(formData: FormData) {
    "use server";
    const c = await requireContext();
    if (!rateLimit(`pwchange:${c.user.id}`, 5, 15 * 60 * 1000)) redirect("/account?error=" + encodeURIComponent("Too many attempts. Try again later."));
    const parsed = schema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) redirect("/account?error=" + encodeURIComponent(parsed.error.issues[0]?.message ?? "Please check the form."));
    const user = await db.user.findUniqueOrThrow({ where: { id: c.user.id } });
    if (!user.passwordHash || !(await bcrypt.compare(parsed.data.current, user.passwordHash))) {
      await audit({ action: "account.password_change_failed", actorUserId: c.user.id });
      redirect("/account?error=" + encodeURIComponent("Your current password is incorrect."));
    }
    await db.user.update({ where: { id: c.user.id }, data: { passwordHash: await hashPassword(parsed.data.next) } });
    await audit({ action: "account.password_changed", actorUserId: c.user.id });
    redirect("/account?ok=1");
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <p className="label">My account</p>
      <h1 className="mt-2 font-serif text-4xl font-semibold">{ctx.user.name}</h1>
      <p className="text-sm text-ink/60 dark:text-gray-400">{ctx.user.email}</p>
      {billing && (
        <Link href="/account/plan" className="card mt-8 flex items-center justify-between gap-4 p-6 transition hover:shadow-md">
          <span>
            <span className="block text-xs uppercase tracking-wider text-ink/60 dark:text-gray-400">My plan</span>
            <span className="block font-medium">{billing.tier.name} · {describeState(billing).label}</span>
          </span>
          <span className="text-sm text-gold">Upgrade or downgrade →</span>
        </Link>
      )}
      <div className="card mt-8 p-6">
        <h2 className="font-medium">Change password</h2>
        {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
        {ok && <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Your password has been changed.</p>}
        <form action={changePassword} className="mt-4 space-y-4">
          <label className="block text-sm">Current password<input name="current" type="password" required autoComplete="current-password" className="input mt-1" /></label>
          <label className="block text-sm">New password<input name="next" type="password" required minLength={10} autoComplete="new-password" className="input mt-1" /></label>
          <label className="block text-sm">Confirm new password<input name="confirm" type="password" required minLength={10} autoComplete="new-password" className="input mt-1" /></label>
          <button className="btn-primary">Update password</button>
        </form>
      </div>
    </div>
  );
}
