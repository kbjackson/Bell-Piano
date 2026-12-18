import Link from "next/link";
import { BellLogo } from "./BellLogo";
import { ThemeToggle } from "./ThemeToggle";
import { getContext } from "@/lib/context";
import { signOut } from "@/lib/auth";
import { TenantSwitcher } from "./TenantSwitcher";
import { isTeacherLike } from "@/lib/teaching";
import { db } from "@/lib/db";
import { Avatar } from "./Avatar";
import { NavLink } from "./NavLink";

const NAV_ITEM = "relative rounded-full px-3.5 py-1.5 font-medium text-ink/75 transition hover:bg-ink/5 hover:text-ink dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white";
const NAV_ACTIVE = "bg-ink/[0.06] !text-ink dark:bg-white/10 dark:!text-white";
const MENU_ITEM = "block rounded-lg px-3 py-2 transition hover:bg-ink/5 dark:hover:bg-white/10";

export async function Header() {
  const ctx = await getContext();
  const unread = ctx ? await db.notification.count({ where: { userId: ctx.user.id, readAt: null } }) : 0;
  const curator = !!ctx && (ctx.user.isSuperAdmin || ctx.roles.includes("CONTENT_MANAGER"));
  return (
    <header className="sticky top-0 z-30 border-b border-ink/[0.07] bg-ivory/80 shadow-[0_1px_0_rgb(255_255_255/0.6)_inset,0_8px_24px_-18px_rgb(31_42_68/0.35)] backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-night/80 dark:shadow-none">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <Link href="/" aria-label="Bell Piano Academy home"><BellLogo /></Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-3">
          {ctx ? (
            <>
              <NavLink href="/dashboard" className={`hidden sm:block ${NAV_ITEM}`} activeClassName={NAV_ACTIVE}>Dashboard</NavLink>
              <NavLink href="/playbooks" className={`hidden sm:block ${NAV_ITEM}`} activeClassName={NAV_ACTIVE}>My Playbooks</NavLink>
              {isTeacherLike(ctx) && <NavLink href="/teach" className={`hidden md:block ${NAV_ITEM}`} activeClassName={NAV_ACTIVE}>Teach</NavLink>}
              {curator && <NavLink href="/curriculum" className={`hidden md:block ${NAV_ITEM}`} activeClassName={NAV_ACTIVE}>Curriculum</NavLink>}
              {ctx.user.isSuperAdmin && <NavLink href="/admin/accounts" className={`hidden md:block ${NAV_ITEM}`} activeClassName={NAV_ACTIVE}>Admin</NavLink>}
              <Link href="/notifications" className="relative rounded-full p-2 hover:bg-ink/5 dark:hover:bg-white/10" aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>
                {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-semibold text-white">{unread > 9 ? "9+" : unread}</span>}
              </Link>
              {ctx.tenants.length > 1 && <TenantSwitcher tenants={ctx.tenants} current={ctx.tenant.id} />}
              <ThemeToggle />
              <details className="relative">
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-ink/10 bg-white py-1 pl-1 pr-2 shadow-[0_1px_2px_rgb(31_42_68/0.06)] transition hover:border-gold/50 dark:border-white/10 dark:bg-night-soft [&::-webkit-details-marker]:hidden">
                  <Avatar userId={ctx.user.id} name={ctx.user.name} updatedAt={ctx.user.avatarUpdatedAt} size={28} />
                  <span className="hidden pr-1 font-medium sm:inline">{ctx.user.name}</span>
                  <svg viewBox="0 0 20 20" className="h-4 w-4 text-ink/40 dark:text-gray-500" fill="currentColor" aria-hidden="true"><path d="M5.2 7.7a.75.75 0 0 1 1.06.02L10 11.6l3.74-3.88a.75.75 0 1 1 1.08 1.04l-4.28 4.44a.75.75 0 0 1-1.08 0L5.18 8.76a.75.75 0 0 1 .02-1.06Z" /></svg>
                </summary>
                <div className="card absolute right-0 mt-2 w-64 origin-top-right p-2 text-sm shadow-[0_24px_48px_-16px_rgb(31_42_68/0.35)] animate-fade-up">
                  <p className="mb-1 border-b border-ink/[0.07] px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold dark:border-white/10">{ctx.tenant.name}</p>
                  <Link href="/dashboard" className={MENU_ITEM}>Dashboard</Link>
                  <Link href="/playbooks" className={MENU_ITEM}>My Playbooks</Link>
                  {isTeacherLike(ctx) && <Link href="/teach" className={MENU_ITEM}>Teaching tools</Link>}
                  {curator && <Link href="/curriculum" className={MENU_ITEM}>Curriculum editor</Link>}
                  {ctx.user.isSuperAdmin && <Link href="/admin/accounts" className={MENU_ITEM}>Accounts &amp; billing</Link>}
                  {ctx.user.isSuperAdmin && <Link href="/admin/plans" className={MENU_ITEM}>Subscription levels</Link>}
                  <Link href="/mic-test" className={MENU_ITEM}>Microphone setup</Link>
                  <Link href="/account" className={MENU_ITEM}>My profile</Link>
                  <Link href="/account/billing" className={MENU_ITEM}>Billing &amp; plan</Link>
                  <Link href="/account/security" className={MENU_ITEM}>Password &amp; security</Link>
                  <form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}>
                    <button className="mt-1 w-full rounded-lg border-t border-ink/[0.07] px-3 py-2 text-left text-ink/70 transition hover:bg-ink/5 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/10">Sign out</button>
                  </form>
                </div>
              </details>
            </>
          ) : (
            <>
              <ThemeToggle />
              <Link href="/login" className={NAV_ITEM}>Sign in</Link>
              <Link href="/signup" className="btn-primary">Start free trial</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
