import Link from "next/link";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { studentScope, invitableRoles, seatsRemaining } from "@/lib/teaching";
import { ROLE_LABEL } from "@/lib/roles";
import { Flash } from "@/components/Flash";
import { inviteAction, revokeInvitation } from "../actions";
import { mailConfigured } from "@/lib/mailer";

export const metadata = { title: "Students" };

export default async function Students({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; link?: string }> }) {
  const ctx = await requireContext();
  const sp = await searchParams;
  const [students, invites, seats] = await Promise.all([
    db.studentProfile.findMany({ where: await studentScope(ctx), include: { user: { select: { email: true } }, guardians: true, classes: { include: { classGroup: true } } }, orderBy: { displayName: "asc" } }),
    db.invitation.findMany({ where: { tenantId: ctx.tenant.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, include: { student: true }, orderBy: { createdAt: "desc" } }),
    seatsRemaining(ctx.tenant.id),
  ]);
  const roles = invitableRoles(ctx).filter((r) => r !== "GUARDIAN");
  return (
    <div className="space-y-8">
      <Flash sp={sp} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card overflow-x-auto lg:col-span-2">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-ink/60 dark:text-gray-400"><tr><th className="p-4">Student</th><th className="p-4">Email</th><th className="p-4">Classes</th><th className="p-4">Guardians</th></tr></thead>
            <tbody className="divide-y divide-ink/10 dark:divide-white/10">
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="p-4"><Link href={`/teach/students/${s.id}`} className="font-medium hover:underline">{s.displayName}</Link>{s.isMinor && <span className="ml-2 rounded-full bg-gold-soft px-2 py-0.5 text-[10px] text-ink">Minor{s.guardianConsent ? "" : " · consent needed"}</span>}</td>
                  <td className="p-4 text-ink/70 dark:text-gray-300">{s.user?.email ?? "—"}</td>
                  <td className="p-4">{s.classes.map((c) => c.classGroup.name).join(", ") || "—"}</td>
                  <td className="p-4">{s.guardians.length}</td>
                </tr>
              ))}
              {students.length === 0 && <tr><td colSpan={4} className="p-4 text-ink/50">No students yet.</td></tr>}
            </tbody>
          </table>
        </div>
        <form action={inviteAction} className="card space-y-3 p-5">
          <h2 className="font-medium">Invite someone</h2>
          <input type="hidden" name="returnTo" value="/teach/students" />
          <label className="block text-sm">Role
            <select name="role" className="input mt-1">{roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
          </label>
          <label className="block text-sm">Name<input name="name" className="input mt-1" /></label>
          <label className="block text-sm">Email<input name="email" type="email" required className="input mt-1" /></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="isMinor" className="mt-1" /> Student is under 13 (needs parent/guardian consent before recording)</label>
          <button className="btn-primary w-full">Send invitation</button>
          <p className="text-xs text-ink/50">{mailConfigured() ? "An email with a sign-up link will be sent." : "Email isn’t configured yet, so you’ll get a link to copy and send yourself."}{seats !== null && ` ${Math.max(0, seats)} student seat${seats === 1 ? "" : "s"} left on your plan.`}</p>
          <p className="text-xs text-ink/50">Invite parents from a student’s page.</p>
        </form>
      </div>
      <div className="card p-5">
        <h2 className="font-medium">Pending invitations ({invites.length})</h2>
        <ul className="mt-3 divide-y divide-ink/10 text-sm dark:divide-white/10">
          {invites.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>{i.name ? `${i.name} · ` : ""}{i.email} · {ROLE_LABEL[i.role]}{i.student ? ` for ${i.student.displayName}` : ""} · expires {i.expiresAt.toLocaleDateString()}</span>
              <form action={revokeInvitation}><input type="hidden" name="id" value={i.id} /><button className="btn-ghost px-3 py-1 text-xs">Revoke</button></form>
            </li>
          ))}
          {invites.length === 0 && <li className="py-2 text-ink/50">None.</li>}
        </ul>
      </div>
    </div>
  );
}
