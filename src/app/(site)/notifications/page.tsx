import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";

export const metadata = { title: "Notifications" };

export default async function Notifications() {
  const ctx = await requireContext();
  const items = await db.notification.findMany({ where: { userId: ctx.user.id }, orderBy: { createdAt: "desc" }, take: 50 });
  async function markAll() {
    "use server";
    const c = await requireContext();
    await db.notification.updateMany({ where: { userId: c.user.id, readAt: null }, data: { readAt: new Date() } });
    revalidatePath("/notifications");
  }
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-3xl font-semibold">Notifications</h1>
        <form action={markAll}><button className="btn-ghost">Mark all as read</button></form>
      </div>
      <ul className="card mt-6 divide-y divide-ink/10 dark:divide-white/10">
        {items.map((n) => (
          <li key={n.id} className={`p-4 text-sm ${n.readAt ? "opacity-60" : ""}`}>
            <Link href={n.link ?? "/dashboard"} className="block">
              <p className="font-medium">{!n.readAt && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-gold" />}{n.title}</p>
              {n.body && <p className="text-ink/70 dark:text-gray-300">{n.body}</p>}
              <p suppressHydrationWarning className="text-xs text-ink/50">{n.createdAt.toLocaleString()}</p>
            </Link>
          </li>
        ))}
        {items.length === 0 && <li className="p-4 text-sm text-ink/50">You’re all caught up.</li>}
      </ul>
    </div>
  );
}
