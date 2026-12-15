import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { Flash } from "@/components/Flash";

export const metadata = { title: "Password & security" };

const schema = z
  .object({ current: z.string().min(1), next: z.string().min(10, "Use at least 10 characters."), confirm: z.string() })
  .refine((v) => v.next === v.confirm, { message: "The new passwords don't match." });

const back = (key: "ok" | "error", msg: string): never => redirect(`/account/security?${key}=${encodeURIComponent(msg)}`);

export default async function Security({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireContext();
  const sp = await searchParams;

  async function changePassword(formData: FormData) {
    "use server";
    const c = await requireContext();
    if (!rateLimit(`pwchange:${c.user.id}`, 5, 15 * 60 * 1000)) back("error", "Too many attempts. Try again later.");
    const parsed = schema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) back("error", parsed.error.issues[0]?.message ?? "Please check the form.");
    const user = await db.user.findUniqueOrThrow({ where: { id: c.user.id } });
    if (!user.passwordHash || !(await bcrypt.compare(parsed.data!.current, user.passwordHash))) {
      await audit({ action: "account.password_change_failed", actorUserId: c.user.id });
      back("error", "Your current password is incorrect.");
    }
    await db.user.update({ where: { id: c.user.id }, data: { passwordHash: await hashPassword(parsed.data!.next) } });
    await audit({ action: "account.password_changed", actorUserId: c.user.id });
    back("ok", "Your password has been changed.");
  }

  return (
    <div className="max-w-md space-y-4">
      <Flash sp={sp} />
      <div className="card p-6">
        <h2 className="font-medium">Change password</h2>
        <form action={changePassword} className="mt-4 space-y-4">
          <label className="block text-sm">Current password<input name="current" type="password" required autoComplete="current-password" className="input mt-1" /></label>
          <label className="block text-sm">New password<input name="next" type="password" required minLength={10} autoComplete="new-password" className="input mt-1" /></label>
          <label className="block text-sm">Confirm new password<input name="confirm" type="password" required minLength={10} autoComplete="new-password" className="input mt-1" /></label>
          <button className="btn-primary">Update password</button>
        </form>
      </div>
      <p className="text-xs text-ink/60 dark:text-gray-400">Two-step sign-in (MFA) is coming in a later update.</p>
    </div>
  );
}
