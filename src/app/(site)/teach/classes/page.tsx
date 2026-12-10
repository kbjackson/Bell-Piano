import Link from "next/link";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { teacherProfileId } from "@/lib/teaching";
import { createClass } from "../actions";

export const metadata = { title: "Classes" };

export default async function Classes() {
  const ctx = await requireContext();
  const isAdmin = ctx.user.isSuperAdmin || ctx.roles.includes("SCHOOL_ADMIN");
  const tp = await teacherProfileId(ctx);
  const classes = await db.classGroup.findMany({ where: { tenantId: ctx.tenant.id, ...(isAdmin ? {} : { teacherProfileId: tp ?? "__none__" }) }, include: { _count: { select: { members: true, assignments: true } }, teacher: { include: { user: { select: { name: true } } } } }, orderBy: { name: "asc" } });
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-3 lg:col-span-2">
        {classes.map((c) => (
          <Link key={c.id} href={`/teach/classes/${c.id}`} className="card flex items-center justify-between p-5 hover:border-gold">
            <span><span className="block font-medium">{c.name}</span><span className="text-sm text-ink/60">{c.description}</span></span>
            <span className="text-right text-sm text-ink/60">{c._count.members} students · {c._count.assignments} assignments{c.teacher ? <span className="block text-xs">{c.teacher.user.name}</span> : null}</span>
          </Link>
        ))}
        {classes.length === 0 && <p className="text-sm text-ink/50">No classes yet. Classes let you assign lessons to a group of students at once.</p>}
      </div>
      <form action={createClass} className="card space-y-3 p-5">
        <h2 className="font-medium">New class</h2>
        <label className="block text-sm">Name<input name="name" required maxLength={80} placeholder="e.g. Tuesday Beginners" className="input mt-1" /></label>
        <label className="block text-sm">Description<input name="description" maxLength={300} className="input mt-1" /></label>
        <button className="btn-primary">Create class</button>
      </form>
    </div>
  );
}
