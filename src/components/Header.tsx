import Link from "next/link";
import { BellLogo } from "./BellLogo";
import { ThemeToggle } from "./ThemeToggle";
import { getContext } from "@/lib/context";
import { signOut } from "@/lib/auth";
import { TenantSwitcher } from "./TenantSwitcher";

export async function Header() {
  const ctx = await getContext();
  return (
    <header className="sticky top-0 z-30 border-b border-ink/10 bg-ivory/85 backdrop-blur dark:border-white/10 dark:bg-night/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" aria-label="Bell Piano home"><BellLogo /></Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-3">
          {ctx ? (
            <>
              <Link href="/dashboard" className="hidden rounded-full px-3 py-1.5 hover:bg-ink/5 sm:block dark:hover:bg-white/10">Dashboard</Link>
              <Link href="/playbooks" className="hidden rounded-full px-3 py-1.5 hover:bg-ink/5 sm:block dark:hover:bg-white/10">My Playbooks</Link>
              {ctx.tenants.length > 1 && <TenantSwitcher tenants={ctx.tenants} current={ctx.tenant.id} />}
              <ThemeToggle />
              <details className="relative">
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-ink/10 bg-white px-2 py-1 dark:border-white/10 dark:bg-night-soft">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-xs font-semibold text-white dark:bg-gold dark:text-night">
                    {ctx.user.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                  </span>
                  <span className="hidden pr-1 sm:inline">{ctx.user.name}</span>
                </summary>
                <div className="card absolute right-0 mt-2 w-60 p-2 text-sm">
                  <p className="px-3 py-2 text-xs text-ink/60 dark:text-gray-400">{ctx.tenant.name}</p>
                  <Link href="/dashboard" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">Dashboard</Link>
                  <Link href="/playbooks" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">My Playbooks</Link>
                  <Link href="/mic-test" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">Microphone setup</Link>
                  <Link href="/account" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">My account &amp; password</Link>
                  <form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}>
                    <button className="w-full rounded-lg px-3 py-2 text-left hover:bg-ink/5 dark:hover:bg-white/10">Sign out</button>
                  </form>
                </div>
              </details>
            </>
          ) : (
            <>
              <ThemeToggle />
              <Link href="/login" className="rounded-full px-3 py-1.5 hover:bg-ink/5 dark:hover:bg-white/10">Sign in</Link>
              <Link href="/signup" className="btn-primary">Start free trial</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
