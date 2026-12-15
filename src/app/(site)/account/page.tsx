import { requireContext } from "@/lib/context";
import { db } from "@/lib/db";
import { Flash } from "@/components/Flash";
import { AvatarUploader } from "@/components/account/AvatarUploader";
import { ROLE_LABEL } from "@/lib/roles";
import {
  avatarUrl,
  CREDENTIAL_KINDS,
  CREDENTIAL_LABEL,
  EXPERTISE_LEVELS,
  fmtDate,
  initials,
  isUnder18,
  MAX_CREDENTIALS,
  parentalApproval,
  ageOn,
} from "@/lib/profile";
import { addCredential, inviteMyGuardian, removeCredential, updateProfile } from "./actions";

export const metadata = { title: "My profile" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const sp = await searchParams;
  const [user, credentials, memberships, studentProfiles, children] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: ctx.user.id } }),
    db.userCredential.findMany({ where: { userId: ctx.user.id }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    db.tenantMembership.findMany({ where: { userId: ctx.user.id }, include: { tenant: { select: { name: true } } }, orderBy: { createdAt: "asc" } }),
    db.studentProfile.findMany({
      where: { userId: ctx.user.id },
      include: { tenant: { select: { name: true, kind: true } }, guardians: { include: { guardian: { select: { name: true, email: true } } } } },
    }),
    db.guardianRelationship.findMany({
      where: { guardianUserId: ctx.user.id },
      include: { student: { select: { displayName: true, isMinor: true, guardianConsent: true } }, tenant: { select: { name: true } } },
    }),
  ]);
  const under18 = isUnder18({ dateOfBirth: user.dateOfBirth, anyMinorProfile: studentProfiles.some((p) => p.isMinor) });
  const dob = user.dateOfBirth ? user.dateOfBirth.toISOString().slice(0, 10) : "";
  const isStudent = studentProfiles.length > 0;
  const currentProfile = studentProfiles.find((p) => p.id === ctx.studentProfileId);
  const pendingInvites = currentProfile
    ? await db.invitation.findMany({ where: { studentProfileId: currentProfile.id, role: "GUARDIAN", acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" }, select: { id: true, email: true, createdAt: true } })
    : [];

  // One row per account (studio/school/family), with all the roles held there.
  const accounts = new Map<string, { name: string; since: Date; roles: string[] }>();
  for (const m of memberships) {
    const a = accounts.get(m.tenantId) ?? { name: m.tenant.name, since: m.createdAt, roles: [] };
    a.roles.push(ROLE_LABEL[m.role]);
    if (m.createdAt < a.since) a.since = m.createdAt;
    accounts.set(m.tenantId, a);
  }

  return (
    <div className="space-y-8">
      <Flash sp={sp} />

      <section className="card p-6">
        <h2 className="font-medium">Profile photo</h2>
        <div className="mt-4"><AvatarUploader initialUrl={avatarUrl(user.id, user.avatarKey ? user.avatarUpdatedAt : null)} initials={initials(user.name)} /></div>
      </section>

      <section className="card p-6">
        <h2 className="font-medium">About me</h2>
        <form action={updateProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">Full name<input name="name" defaultValue={user.name} required maxLength={80} autoComplete="name" className="input mt-1" /></label>
          <label className="block text-sm">Headline <span className="text-ink/50">(optional)</span><input name="headline" defaultValue={user.headline ?? ""} maxLength={120} placeholder="e.g. Piano teacher in Nashville" className="input mt-1" /></label>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm">Level of expertise</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {EXPERTISE_LEVELS.map((l) => (
                <label key={l.value} className="flex cursor-pointer items-start gap-2 rounded-xl border border-ink/10 p-3 text-sm has-[:checked]:border-gold has-[:checked]:bg-gold-soft/40 dark:border-white/10 dark:has-[:checked]:bg-white/5">
                  <input type="radio" name="expertiseLevel" value={l.value} defaultChecked={user.expertiseLevel === l.value} className="mt-1" />
                  <span><span className="block font-medium">{l.label}</span><span className="block text-xs text-ink/60 dark:text-gray-400">{l.hint}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm sm:col-span-2">About me <span className="text-ink/50">(optional)</span><textarea name="bio" defaultValue={user.bio ?? ""} maxLength={2000} rows={4} placeholder="Your musical background, favourite composers, goals…" className="input mt-1" /></label>
          <label className="block text-sm">
            Date of birth <span className="text-ink/50">(optional, private)</span>
            <input name="dateOfBirth" type="date" defaultValue={dob} max={new Date().toISOString().slice(0, 10)} className="input mt-1" />
            <span className="mt-1 block text-xs text-ink/60 dark:text-gray-400">Only you can see this. Students under 18 need a parent or guardian&apos;s approval.</span>
          </label>
          <div className="text-sm">
            <p>Email</p>
            <p className="mt-2 text-ink/70 dark:text-gray-300">{user.email}</p>
            <p className="mt-1 text-xs text-ink/60 dark:text-gray-400">To change your sign-in email, contact support.</p>
          </div>
          <div className="sm:col-span-2"><button className="btn-primary">Save profile</button></div>
        </form>
      </section>

      {under18 && (
        <section className="card p-6" aria-labelledby="parental-approval">
          <h2 id="parental-approval" className="font-medium">Parental approval</h2>
          <p className="mt-1 text-sm text-ink/70 dark:text-gray-300">
            {user.dateOfBirth ? `You're ${ageOn(user.dateOfBirth)}, so` : "Because you're under 18,"} a parent or legal guardian needs to approve your Bell Piano Academy account. Students under 13 can&apos;t save practice recordings until they do.
          </p>
          <div className="mt-4 space-y-4">
            {studentProfiles.map((p) => {
              const a = parentalApproval(p.guardians, p.guardianConsent);
              return (
                <div key={p.id} className="rounded-xl border border-ink/10 p-4 dark:border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{p.tenant.kind === "INDIVIDUAL" ? "My account" : p.tenant.name}</p>
                    <ApprovalBadge status={a.status} at={a.approvedAt} />
                  </div>
                  <ul className="mt-2 space-y-1 text-sm">
                    {p.guardians.map((g) => (
                      <li key={g.id} className="flex flex-wrap justify-between gap-2">
                        <span>{g.guardian.name} <span className="text-ink/60 dark:text-gray-400">· {g.relationship}</span></span>
                        <span className="text-ink/60 dark:text-gray-400">{g.consentGivenAt ? `Approved ${fmtDate(g.consentGivenAt)}` : "Not yet approved"}</span>
                      </li>
                    ))}
                    {p.id === currentProfile?.id && pendingInvites.map((i) => (
                      <li key={i.id} className="flex flex-wrap justify-between gap-2">
                        <span>{i.email}</span>
                        <span className="text-ink/60 dark:text-gray-400">Invited {fmtDate(i.createdAt)}, waiting to accept</span>
                      </li>
                    ))}
                    {p.guardians.length === 0 && !(p.id === currentProfile?.id && pendingInvites.length) && <li className="text-ink/60 dark:text-gray-400">No parent or guardian is linked yet.{p.guardianConsent ? ` Your teacher recorded written consent on ${fmtDate(p.guardianConsent)}.` : ""}</li>}
                  </ul>
                </div>
              );
            })}
            {!isStudent && <p className="text-sm text-ink/60 dark:text-gray-400">No student enrolment yet. Approval is requested when you join a studio or class as a student.</p>}
          </div>
          {currentProfile && parentalApproval(currentProfile.guardians, currentProfile.guardianConsent).status !== "approved" && (
            <form action={inviteMyGuardian} className="mt-4 grid gap-3 rounded-xl bg-gold-soft/40 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end dark:bg-white/5">
              <p className="text-sm sm:col-span-3">Invite your parent or guardian{currentProfile.tenant.kind === "INDIVIDUAL" ? "" : ` to ${currentProfile.tenant.name}`}. They&apos;ll get an email with a link to create their account and approve yours.</p>
              <label className="block text-sm">Their name<input name="name" maxLength={80} className="input mt-1" /></label>
              <label className="block text-sm">Their email<input name="email" type="email" required className="input mt-1" /></label>
              <button className="btn-primary">{pendingInvites.length ? "Send another invitation" : "Send invitation"}</button>
            </form>
          )}
        </section>
      )}

      {children.length > 0 && (
        <section className="card p-6">
          <h2 className="font-medium">Students I&apos;m a parent or guardian for</h2>
          <ul className="mt-3 divide-y divide-ink/10 text-sm dark:divide-white/10">
            {children.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{c.student.displayName} <span className="text-ink/60 dark:text-gray-400">· {c.relationship} · {c.tenant.name}</span></span>
                {c.consentGivenAt ? <ApprovalBadge status="approved" at={c.consentGivenAt} /> : <a href="/dashboard" className="text-gold hover:underline">Review and approve →</a>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card p-6">
        <h2 className="font-medium">Certifications &amp; education</h2>
        <p className="mt-1 text-sm text-ink/60 dark:text-gray-400">Music certifications, degrees, diplomas, conservatories and other higher-learning institutions.</p>
        <ul className="mt-4 divide-y divide-ink/10 dark:divide-white/10">
          {credentials.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-4 py-3">
              <div>
                <p className="font-medium">{c.title}</p>
                <p className="text-sm text-ink/60 dark:text-gray-400">{[CREDENTIAL_LABEL[c.kind], c.institution, c.year].filter(Boolean).join(" · ")}</p>
              </div>
              <form action={removeCredential}>
                <input type="hidden" name="id" value={c.id} />
                <button className="text-sm text-ink/60 hover:text-red-700 dark:text-gray-400" aria-label={`Remove ${c.title}`}>Remove</button>
              </form>
            </li>
          ))}
          {credentials.length === 0 && <li className="py-3 text-sm text-ink/50">Nothing listed yet.</li>}
        </ul>
        {credentials.length < MAX_CREDENTIALS && (
          <form action={addCredential} className="mt-4 grid gap-3 rounded-xl bg-ink/[0.03] p-4 sm:grid-cols-2 dark:bg-white/5">
            <label className="block text-sm">Type
              <select name="kind" className="input mt-1" defaultValue="CERTIFICATION">
                {CREDENTIAL_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
            </label>
            <label className="block text-sm">Title<input name="title" required maxLength={160} placeholder="e.g. Bachelor of Music, Piano Performance" className="input mt-1" /></label>
            <label className="block text-sm">Institution or issuing body<input name="institution" maxLength={160} placeholder="e.g. Belmont University" className="input mt-1" /></label>
            <label className="block text-sm">Year <span className="text-ink/50">(optional)</span><input name="year" inputMode="numeric" pattern="\d{4}" maxLength={4} placeholder="2018" className="input mt-1" /></label>
            <div className="sm:col-span-2"><button className="btn-ghost">Add</button></div>
          </form>
        )}
      </section>

      <section className="card p-6">
        <h2 className="font-medium">Membership</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-ink/60 dark:text-gray-400">Joined Bell Piano Academy</dt>
          <dd>{fmtDate(user.createdAt)}</dd>
        </dl>
        <ul className="mt-3 divide-y divide-ink/10 text-sm dark:divide-white/10">
          {[...accounts.values()].map((a) => (
            <li key={a.name + a.since.getTime()} className="flex flex-wrap justify-between gap-2 py-2">
              <span>{a.name} <span className="text-ink/60 dark:text-gray-400">· {a.roles.join(", ")}</span></span>
              <span className="text-ink/60 dark:text-gray-400">since {fmtDate(a.since)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ApprovalBadge({ status, at }: { status: "approved" | "pending" | "no_guardian"; at: Date | null }) {
  if (status === "approved") return <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Approved{at ? ` ${fmtDate(at)}` : ""}</span>;
  return <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">{status === "pending" ? "Waiting for approval" : "Approval needed"}</span>;
}
