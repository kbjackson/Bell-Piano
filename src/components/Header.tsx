import Link from "next/link";
import { BellLogo } from "./BellLogo";
import { ThemeToggle } from "./ThemeToggle";
import { getContext } from "@/lib/context";
import { signOut } from "@/lib/auth";
import { TenantSwitcher } from "./TenantSwitcher";
import { isTeacherLike } from "@/lib/teaching";
import { db } from "@/lib/db";
import { Avatar } from "./Avatar";

export async function Header() {
  const ctx = await getContext();
  const unread = ctx ? await db.notification.count({ where: { userId: ctx.user.id, readAt: null } }) : 0;
  const curator = !!ctx && (ctx.user.isSuperAdmin || ctx.roles.includes("CONTENT_MANAGER"));
  return (
    <header className="sticky top-0 z-30 border-b border-ink/10 bg-ivory/85 backdrop-blur dark:border-white/10 dark:bg-night/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <Link href="/" aria-label="Bell Piano Academy home"><BellLogo /></Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-3">
          {ctx ? (
            <>
              <Link href="/dashboard" className="hidden rounded-full px-3 py-1.5 hover:bg-ink/5 sm:block dark:hover:bg-white/10">Dashboard</Link>
              <Link href="/playbooks" className="hidden rounded-full px-3 py-1.5 hover:bg-ink/5 sm:block dark:hover:bg-white/10">My Playbooks</Link>
              {isTeacherLike(ctx) && <Link href="/teach" className="hidden rounded-full px-3 py-1.5 hover:bg-ink/5 md:block dark:hover:bg-white/10">Teach</Link>}
              {curator && <Link href="/curriculum" className="hidden rounded-full px-3 py-1.5 hover:bg-ink/5 md:block dark:hover:bg-white/10">Curriculum</Link>}
              {ctx.user.isSuperAdmin && <Link href="/admin/accounts" className="hidden rounded-full px-3 py-1.5 hover:bg-ink/5 md:block dark:hover:bg-white/10">Admin</Link>}
              <Link href="/notifications" className="relative rounded-full p-2 hover:bg-ink/5 dark:hover:bg-white/10" aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>
                {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-semibold text-white">{unread > 9 ? "9+" : unread}</span>}
              </Link>
              {ctx.tenants.length > 1 && <TenantSwitcher tenants={ctx.tenants} current={ctx.tenant.id} />}
              <ThemeToggle />
              <details className="relative">
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-ink/10 bg-white px-2 py-1 dark:border-white/10 dark:bg-night-soft">
                  <Avatar userId={ctx.user.id} name={ctx.user.name} updatedAt={ctx.user.avatarUpdatedAt} size={28} />
                  <span className="hidden pr-1 sm:inline">{ctx.user.name}</span>
                </summary>
                <div className="card absolute right-0 mt-2 w-60 p-2 text-sm">
                  <p className="px-3 py-2 text-xs text-ink/60 dark:text-gray-400">{ctx.tenant.name}</p>
                  <Link href="/dashboard" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">Dashboard</Link>
                  <Link href="/playbooks" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">My Playbooks</Link>
                  {isTeacherLike(ctx) && <Link href="/teach" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">Teaching tools</Link>}
                  {curator && <Link href="/curriculum" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">Curriculum editor</Link>}
                  {ctx.user.isSuperAdmin && <Link href="/admin/accounts" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">Accounts &amp; billing</Link>}
                  {ctx.user.isSuperAdmin && <Link href="/admin/plans" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">Subscription levels</Link>}
                  <Link href="/mic-test" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">Microphone setup</Link>
                  <Link href="/account" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">My profile</Link>
                  <Link href="/account/billing" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">Billing &amp; plan</Link>
                  <Link href="/account/security" className="block rounded-lg px-3 py-2 hover:bg-ink/5 dark:hover:bg-white/10">Password &amp; security</Link>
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
