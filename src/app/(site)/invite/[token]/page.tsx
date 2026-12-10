import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth, signIn, hashPassword } from "@/lib/auth";
import { findInvitation, acceptInvitation } from "@/lib/invitations";
import { ROLE_LABEL } from "@/lib/roles";
import { TENANT_COOKIE } from "@/lib/context";
import { rateLimit } from "@/lib/rate-limit";

export const metadata = { title: "Accept invitation" };

export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const { token } = await params;
  const { error } = await searchParams;
  const inv = await findInvitation(token);
  if (!inv) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="font-serif text-3xl font-semibold">Invitation not available</h1>
        <p className="mt-2 text-sm text-ink/60">This link has expired, was revoked or was already used. Ask your teacher for a new one.</p>
        <Link href="/login" className="btn-primary mt-6">Sign in</Link>
      </div>
    );
  }
  const session = await auth();
  const existing = await db.user.findUnique({ where: { email: inv.email }, select: { id: true } });
  const studio = inv.tenant.brandName ?? inv.tenant.name;

  async function accept() {
    "use server";
    const s = await auth();
    if (!s?.user?.id) redirect(`/login?next=/invite/${token}`);
    let tenantId: string;
    try {
      tenantId = (await acceptInvitation(token, s.user.id)).tenantId;
    } catch (e) {
      redirect(`/invite/${token}?error=${encodeURIComponent((e as Error).message)}`);
    }
    (await cookies()).set(TENANT_COOKIE, tenantId!, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
    redirect("/dashboard");
  }

  async function register(formData: FormData) {
    "use server";
    const i = await findInvitation(token);
    if (!i) redirect(`/invite/${token}`);
    if (!rateLimit(`invite-register:${token}`, 5, 60 * 60 * 1000)) redirect(`/invite/${token}?error=Too%20many%20attempts`);
    const parsed = z.object({ name: z.string().trim().min(2).max(80), password: z.string().min(10, "Use at least 10 characters."), agree: z.literal("on") }).safeParse(Object.fromEntries(formData));
    if (!parsed.success) redirect(`/invite/${token}?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Check the form")}`);
    if (await db.user.findUnique({ where: { email: i!.email } })) redirect(`/login?next=/invite/${token}`);
    const user = await db.user.create({ data: { email: i!.email, name: parsed.data!.name, passwordHash: await hashPassword(parsed.data!.password), emailVerified: new Date() } });
    await acceptInvitation(token, user.id);
    (await cookies()).set(TENANT_COOKIE, i!.tenantId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
    await signIn("credentials", { email: i!.email, password: parsed.data!.password, redirectTo: "/dashboard" });
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card p-8">
        <p className="label">You’re invited</p>
        <h1 className="mt-1 font-serif text-3xl font-semibold">Join {studio}</h1>
        <p className="mt-2 text-sm text-ink/70 dark:text-gray-300">{inv.invitedBy.name} invited <strong>{inv.email}</strong> to Bell Piano Academy as a <strong>{ROLE_LABEL[inv.role]}</strong>{inv.student ? ` for ${inv.student.displayName}` : ""}.</p>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {session?.user ? (
          <form action={accept} className="mt-6">
            <p className="mb-3 text-sm">Signed in as {session.user.email}.</p>
            <button className="btn-primary w-full">Accept invitation</button>
          </form>
        ) : existing ? (
          <div className="mt-6"><p className="text-sm">You already have a Bell Piano Academy account. Sign in to accept.</p><Link href={`/login?next=/invite/${token}`} className="btn-primary mt-3 w-full">Sign in to accept</Link></div>
        ) : (
          <form action={register} className="mt-6 space-y-4">
            <label className="block text-sm">Your name<input name="name" required defaultValue={inv.role === "STUDENT" ? inv.name ?? "" : ""} className="input mt-1" /></label>
            <label className="block text-sm">Choose a password<input name="password" type="password" minLength={10} required autoComplete="new-password" className="input mt-1" /></label>
            <label className="flex items-start gap-2 text-sm"><input name="agree" type="checkbox" required className="mt-1" /> I agree to the terms and privacy policy{inv.role === "STUDENT" && inv.isMinor ? " (a parent or guardian is completing this for a child under 13)" : ""}.</label>
            <button className="btn-primary w-full">Create account &amp; join</button>
          </form>
        )}
      </div>
    </div>
  );
}
