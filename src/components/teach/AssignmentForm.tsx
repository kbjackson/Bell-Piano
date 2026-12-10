import { entitledPlaybooks } from "@/lib/curriculum";
import { createAssignment } from "@/app/(site)/teach/actions";

/** Server component: assign a playbook or a single lesson to a student or class. */
export async function AssignmentForm({ tenantId, fixedTarget, returnTo, targets }: { tenantId: string; fixedTarget?: string; returnTo: string; targets?: { value: string; label: string }[] }) {
  const books = await entitledPlaybooks(tenantId);
  return (
    <form action={createAssignment} className="space-y-2 text-sm">
      <input type="hidden" name="returnTo" value={returnTo} />
      {fixedTarget ? (
        <input type="hidden" name="target" value={fixedTarget} />
      ) : (
        <label className="block">Assign to
          <select name="target" required className="input mt-1">
            <option value="">Choose…</option>
            {targets?.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>
      )}
      <label className="block">What
        <select name="content" required className="input mt-1">
          {books.map((b) => (
            <optgroup key={b.id} label={b.title}>
              <option value={`playbook:${b.id}`}>Whole playbook: {b.title}</option>
              {b.editions[0].lessons.map((l) => <option key={l.id} value={`lesson:${l.id}`}>Lesson {l.number}: {l.title}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="block">Practice goal / note<input name="goal" maxLength={300} placeholder="e.g. 15 minutes a day, focus on even rhythm" className="input mt-1" /></label>
      <label className="block">Due date<input name="dueAt" type="date" className="input mt-1" /></label>
      <button className="btn-primary">Assign</button>
    </form>
  );
}
