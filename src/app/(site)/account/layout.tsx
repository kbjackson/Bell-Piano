import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { Avatar } from "@/components/Avatar";
import { AccountTabs } from "@/components/account/AccountTabs";
import { canManageBilling } from "@/lib/billing/subscriptions";
import { EXPERTISE_LABEL, fmtDate } from "@/lib/profile";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext();
  const [user, billing] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: ctx.user.id }, select: { createdAt: true, expertiseLevel: true, headline: true } }),
    canManageBilling(ctx),
  ]);
  const tabs = [
    { href: "/account", label: "Profile" },
    ...(billing ? [{ href: "/account/billing", label: "Billing" }, { href: "/account/plan", label: "Plan" }] : []),
    { href: "/account/security", label: "Password & security" },
  ];
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center gap-5">
        <Avatar userId={ctx.user.id} name={ctx.user.name} updatedAt={ctx.user.avatarUpdatedAt} size={72} />
        <div className="min-w-0 flex-1">
          <p className="label">My account</p>
          <h1 className="font-serif text-4xl font-semibold">{ctx.user.name}</h1>
          {user.headline && <p className="text-ink/70 dark:text-gray-300">{user.headline}</p>}
          <p className="mt-1 text-sm text-ink/60 dark:text-gray-400">
            {ctx.user.email} · Member since {fmtDate(user.createdAt)}
            {user.expertiseLevel && <> · <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs text-ink">{EXPERTISE_LABEL[user.expertiseLevel]}</span></>}
          </p>
        </div>
      </div>
      <div className="mt-8"><AccountTabs tabs={tabs} /></div>
      <div className="mt-8">{children}</div>
    </div>
  );
}
