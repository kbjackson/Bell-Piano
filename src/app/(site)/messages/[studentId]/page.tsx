import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { assertThreadAccess, threadParticipants } from "@/lib/messaging";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";

export const metadata = { title: "Messages" };

export default async function Messages({ params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params;
  const ctx = await requireContext();
  let sp;
  try { sp = await assertThreadAccess(ctx, studentId); } catch { notFound(); }
  const messages = await db.message.findMany({ where: { tenantId: ctx.tenant.id, studentProfileId: sp.id }, include: { author: { select: { name: true, id: true } } }, orderBy: { createdAt: "asc" }, take: 200 });
  await db.notification.updateMany({ where: { userId: ctx.user.id, kind: "message", link: `/messages/${sp.id}`, readAt: null }, data: { readAt: new Date() } });

  async function send(formData: FormData) {
    "use server";
    const c = await requireContext();
    const s = await assertThreadAccess(c, studentId);
    const body = z.string().trim().min(1).max(4000).safeParse(formData.get("body"));
    if (!body.success || !rateLimit(`msg:${c.user.id}`, 30, 60 * 60 * 1000)) redirect(`/messages/${studentId}`);
    const m = await db.message.create({ data: { tenantId: c.tenant.id, studentProfileId: s.id, authorUserId: c.user.id, body: body.data! } });
    const to = await threadParticipants(s.id, c.user.id);
    if (to.length) await db.notification.createMany({ data: to.map((userId) => ({ tenantId: c.tenant.id, userId, kind: "message", title: `New message from ${c.user.name}`, body: body.data!.slice(0, 140), link: `/messages/${s.id}` })) });
    await audit({ action: "message.send", tenantId: c.tenant.id, actorUserId: c.user.id, targetType: "message", targetId: m.id });
    revalidatePath(`/messages/${studentId}`);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p className="label">Messages</p>
      <h1 className="mt-1 font-serif text-3xl font-semibold">About {sp.displayName}</h1>
      <p className="text-sm text-ink/60 dark:text-gray-400">Visible to {sp.displayName}, their teachers and linked parents or guardians.</p>
      <div className="card mt-6 space-y-3 p-5">
        {messages.length === 0 && <p className="text-sm text-ink/50">No messages yet.</p>}
        {messages.map((m) => {
          const mine = m.author.id === ctx.user.id;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : ""}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${mine ? "bg-ink text-white dark:bg-gold dark:text-night" : "bg-ink/5 dark:bg-white/10"}`}>
                <p className="whitespace-pre-wrap">{m.body}</p>
                <p suppressHydrationWarning className={`mt-1 text-[11px] ${mine ? "text-white/70 dark:text-night/70" : "text-ink/50"}`}>{m.author.name} · {m.createdAt.toLocaleString()}</p>
              </div>
            </div>
          );
        })}
        <form action={send} className="flex gap-2 border-t border-ink/10 pt-3 dark:border-white/10">
          <textarea name="body" required maxLength={4000} className="input min-h-12" placeholder="Write a message…" aria-label="Message" />
          <button className="btn-primary self-end">Send</button>
        </form>
      </div>
    </div>
  );
}
