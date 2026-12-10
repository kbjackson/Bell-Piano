import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { studentScope, teacherProfileId } from "@/lib/teaching";
import { Flash } from "@/components/Flash";
import { AssignmentForm } from "@/components/teach/AssignmentForm";
import { deleteAssignment } from "../actions";

export const metadata = { title: "Assignments" };

export default async function Assignments({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const ctx = await requireContext();
  const isAdmin = ctx.user.isSuperAdmin || ctx.roles.includes("SCHOOL_ADMIN");
  const tp = await teacherProfileId(ctx);
  const [students, classes] = await Promise.all([
    db.studentProfile.findMany({ where: await studentScope(ctx), orderBy: { displayName: "asc" } }),
    db.classGroup.findMany({ where: { tenantId: ctx.tenant.id, ...(isAdmin ? {} : { teacherProfileId: tp ?? "__none__" }) }, orderBy: { name: "asc" } }),
  ]);
  const assignments = await db.lessonAssignment.findMany({
    where: { tenantId: ctx.tenant.id, OR: [{ studentProfileId: { in: students.map((s) => s.id) } }, { classGroupId: { in: classes.map((c) => c.id) } }] },
    include: { student: true, classGroup: true, lesson: true, playbook: true, assignedBy: { select: { name: true } } },
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
  });
  const targets = [...classes.map((c) => ({ value: `class:${c.id}`, label: `Class: ${c.name}` })), ...students.map((s) => ({ value: `student:${s.id}`, label: s.displayName }))];
  return (
    <div className="space-y-6">
      <Flash sp={await searchParams} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card overflow-x-auto lg:col-span-2">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-ink/60"><tr><th className="p-3">For</th><th className="p-3">Assignment</th><th className="p-3">Due</th><th className="p-3"></th></tr></thead>
            <tbody className="divide-y divide-ink/10 dark:divide-white/10">
              {assignments.map((a) => (
                <tr key={a.id}>
                  <td className="p-3">{a.classGroup ? `Class: ${a.classGroup.name}` : a.student?.displayName}</td>
                  <td className="p-3"><span className="font-medium">{a.lesson ? `Lesson ${a.lesson.number}: ${a.lesson.title}` : a.playbook?.title}</span>{a.goal && <span className="block text-xs text-ink/60">{a.goal}</span>}</td>
                  <td className="p-3">{a.dueAt?.toLocaleDateString() ?? "—"}</td>
                  <td className="p-3 text-right"><form action={deleteAssignment}><input type="hidden" name="id" value={a.id} /><button className="text-xs text-red-700 hover:underline">Remove</button></form></td>
                </tr>
              ))}
              {assignments.length === 0 && <tr><td colSpan={4} className="p-3 text-ink/50">No assignments yet.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card p-5"><h2 className="mb-3 font-medium">New assignment</h2><AssignmentForm tenantId={ctx.tenant.id} targets={targets} returnTo="/teach/assignments" /></div>
      </div>
    </div>
  );
}
