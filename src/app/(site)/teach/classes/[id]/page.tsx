import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { studentScope, teacherProfileId } from "@/lib/teaching";
import { completionPct } from "@/lib/curriculum";
import { Flash } from "@/components/Flash";
import { AssignmentForm } from "@/components/teach/AssignmentForm";
import { addClassMember, removeClassMember, deleteClass, deleteAssignment } from "../../actions";

export default async function ClassPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const ctx = await requireContext();
  const c = await db.classGroup.findUnique({ where: { id }, include: { members: { include: { student: { include: { progress: true } } } }, assignments: { include: { lesson: true, playbook: true }, orderBy: { createdAt: "desc" } } } });
  const isAdmin = ctx.user.isSuperAdmin || ctx.roles.includes("SCHOOL_ADMIN");
  if (!c || c.tenantId !== ctx.tenant.id || (!isAdmin && c.teacherProfileId !== (await teacherProfileId(ctx)))) notFound();
  const all = await db.studentProfile.findMany({ where: await studentScope(ctx), orderBy: { displayName: "asc" } });
  const memberIds = new Set(c.members.map((m) => m.studentProfileId));
  const lessonCount = await db.lesson.count({ where: { edition: { playbook: { slug: "foundations" }, isCurrent: true } } });
  return (
    <div className="space-y-6">
      <Flash sp={await searchParams} />
      <div className="flex items-end justify-between">
        <div><h1 className="font-serif text-4xl font-semibold">{c.name}</h1><p className="text-sm text-ink/60">{c.description}</p></div>
        <form action={deleteClass}><input type="hidden" name="classId" value={c.id} /><button className="btn-ghost text-red-700">Delete class</button></form>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-medium">Students ({c.members.length})</h2>
          <ul className="mt-3 divide-y divide-ink/10 text-sm dark:divide-white/10">
            {c.members.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2">
                <Link href={`/teach/students/${m.studentProfileId}`} className="hover:underline">{m.student.displayName}</Link>
                <span className="flex items-center gap-3"><span className="text-xs text-ink/60">{completionPct(m.student.progress.map((p) => p.status), lessonCount)}%</span>
                <form action={removeClassMember}><input type="hidden" name="classId" value={c.id} /><input type="hidden" name="studentProfileId" value={m.studentProfileId} /><button className="text-xs text-red-700 hover:underline">Remove</button></form></span>
              </li>
            ))}
          </ul>
          <form action={addClassMember} className="mt-4 flex gap-2">
            <input type="hidden" name="classId" value={c.id} />
            <select name="studentProfileId" className="input">{all.filter((s) => !memberIds.has(s.id)).map((s) => <option key={s.id} value={s.id}>{s.displayName}</option>)}</select>
            <button className="btn-primary shrink-0" disabled={all.every((s) => memberIds.has(s.id))}>Add</button>
          </form>
        </div>
        <div className="card p-5">
          <h2 className="font-medium">Class assignments</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {c.assignments.map((a) => (
              <li key={a.id} className="flex justify-between gap-2 rounded-lg bg-ink/5 p-3 dark:bg-white/5">
                <span><span className="font-medium">{a.lesson ? `Lesson ${a.lesson.number}: ${a.lesson.title}` : a.playbook?.title}</span>{a.goal && <span className="block text-ink/70">{a.goal}</span>}{a.dueAt && <span className="block text-xs text-ink/50">Due {a.dueAt.toLocaleDateString()}</span>}</span>
                <form action={deleteAssignment}><input type="hidden" name="id" value={a.id} /><button className="text-xs text-red-700 hover:underline">Remove</button></form>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-ink/10 pt-4 dark:border-white/10"><AssignmentForm tenantId={ctx.tenant.id} fixedTarget={`class:${c.id}`} returnTo={`/teach/classes/${c.id}`} /></div>
        </div>
      </div>
    </div>
  );
}
