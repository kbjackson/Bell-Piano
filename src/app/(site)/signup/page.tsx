import { redirect } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { signIn } from "@/lib/auth";
import { createIndividualAccount } from "@/lib/onboarding";
import { rateLimit } from "@/lib/rate-limit";
import { headers } from "next/headers";
import { TRIAL_DAYS } from "@/lib/plans";

export const metadata = { title: "Start your free trial" };

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(10, "Use at least 10 characters."),
  agree: z.literal("on"),
});

export default async function Signup({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;

  async function signup(formData: FormData) {
    "use server";
    const ip = (await headers()).get("x-forwarded-for") ?? "local";
    if (!rateLimit(`signup:${ip}`, 5, 60 * 60 * 1000)) redirect("/signup?error=" + encodeURIComponent("Too many attempts. Please try again later."));
    const parsed = schema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) redirect("/signup?error=" + encodeURIComponent(parsed.error.issues[0]?.message ?? "Please check the form."));
    try {
      await createIndividualAccount(parsed.data);
    } catch (e) {
      redirect("/signup?error=" + encodeURIComponent((e as Error).message));
    }
    await signIn("credentials", { email: parsed.data.email, password: parsed.data.password, redirectTo: "/dashboard" });
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card relative overflow-hidden p-8 shadow-[0_30px_60px_-30px_rgb(31_42_68/0.4)] sm:p-10">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-ink via-gold to-ink dark:from-gold-soft dark:via-gold dark:to-gold-soft" />
        <p className="label">{TRIAL_DAYS}-day free trial</p>
        <h1 className="mt-1 font-serif text-3xl font-semibold">Create your student account</h1>
        <p className="mt-1 text-sm text-ink/60 dark:text-gray-400">Independent students can start right away. Teachers and studios: <a className="underline" href="mailto:hello@example.com">contact us</a>.</p>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
        <form action={signup} className="mt-6 space-y-4">
          <label className="block text-sm font-medium">Your name<input name="name" required className="input mt-1" autoComplete="name" /></label>
          <label className="block text-sm font-medium">Email<input name="email" type="email" required className="input mt-1" autoComplete="email" /></label>
          <label className="block text-sm font-medium">Password<input name="password" type="password" minLength={10} required className="input mt-1" autoComplete="new-password" /></label>
          <label className="flex items-start gap-2 text-sm"><input name="agree" type="checkbox" required className="mt-1" /> I am 13 or older (or a parent/guardian creating this account) and agree to the terms and privacy policy.</label>
          <button className="btn-primary w-full py-3">Start learning</button>
        </form>
        <p className="mt-6 text-center text-sm">Already have an account? <Link href="/login" className="font-medium text-gold underline decoration-gold/50 underline-offset-4 hover:decoration-gold">Sign in</Link></p>
      </div>
    </div>
  );
}
