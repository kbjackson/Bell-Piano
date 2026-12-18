import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth";
import { getContext } from "@/lib/context";
import Link from "next/link";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  if (await getContext()) redirect("/dashboard");
  const { error, next } = await searchParams;

  async function login(formData: FormData) {
    "use server";
    try {
      await signIn("credentials", {
        email: formData.get("email"),
        password: formData.get("password"),
        redirectTo: typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard",
      });
    } catch (e) {
      if (e instanceof AuthError) redirect("/login?error=1");
      throw e;
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl items-stretch gap-8 px-4 py-14 lg:grid-cols-[1fr_28rem]">
      <div aria-hidden="true" className="dark brand-band hidden overflow-hidden rounded-3xl p-10 shadow-[0_30px_60px_-30px_rgb(16_20_31/0.6)] lg:flex lg:flex-col lg:justify-end">
        <p className="label">Bell Piano Academy™</p>
        <p className="mt-4 font-serif text-5xl font-semibold leading-[1.05] text-white">Learn. Practice.<br /><span className="gold-text pr-1">Record. Master.</span></p>
      </div>
      <div>
      <div className="card relative overflow-hidden p-8 shadow-[0_30px_60px_-30px_rgb(31_42_68/0.4)] sm:p-10">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-ink via-gold to-ink dark:from-gold-soft dark:via-gold dark:to-gold-soft" />
        <h1 className="font-serif text-3xl font-semibold">Welcome back</h1>
        <p className="mt-1 text-sm text-ink/60 dark:text-gray-400">Sign in to continue your practice.</p>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">That email and password don’t match. Please try again.</p>}
        <form action={login} className="mt-6 space-y-4">
          <label className="block text-sm font-medium">Email<input name="email" type="email" required autoComplete="email" className="input mt-1" /></label>
          <label className="block text-sm font-medium">Password<input name="password" type="password" required autoComplete="current-password" className="input mt-1" /></label>
          <button className="btn-primary w-full py-3">Sign in</button>
        </form>
        <p className="mt-6 text-center text-sm">New to Bell Piano Academy? <Link href="/signup" className="font-medium text-gold underline decoration-gold/50 underline-offset-4 hover:decoration-gold">Start a free trial</Link></p>
      </div>
      {process.env.NODE_ENV !== "production" || process.env.SHOW_DEMO_ACCOUNTS === "true" ? (
        <div className="mt-6 rounded-2xl border border-dashed border-gold/50 bg-white/50 p-4 dark:bg-white/[0.02] text-xs text-ink/70 dark:text-gray-400">
          <p className="font-semibold">Demo accounts (password: BellPiano!2026)</p>
          <p className="mt-1">student@ · teacher@ · parent@ · studio@ · solo@ · curriculum@ · admin@ bellpiano.test</p>
        </div>
      ) : null}
      </div>
    </div>
  );
}
