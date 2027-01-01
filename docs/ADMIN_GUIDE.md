# Administrator guide

## Roles
| Role | Can |
| --- | --- |
| Platform Super Administrator | See all tenants; manage curriculum; full access |
| Studio Administrator | Studio settings, see all studio students, review recordings |
| Music Teacher | Invite students and parents, manage classes and assignments, review recordings with written or spoken feedback, approve lessons, run reports |
| Student | Practice, record, submit, track progress |
| Parent / Guardian | Give recording consent, view linked children's progress, reports and feedback, message the teacher |
| Curriculum Manager (SSB staff) | Create and edit playbooks, lessons and editions; upload sheet music and audio; publish |

## Studio settings (Dashboard → Studio administration)
- **Studio display name** — shown next to Bell Piano for co-branding.
- **Require teacher approval** — when on, “Mark as completed” sets *Teacher Review Required* until a teacher approves.

## Teaching (menu → Teach)
- **Students** — invite students, teachers (admins only) or parents by email. If email isn't configured yet (no SMTP settings), you get a link to copy and send yourself. Invitations last 14 days and use a studio seat. Tick *under 13* for children: they can practice, but recordings aren't saved until a parent consents (online, or tick *parental consent received* on the student's page for a signed paper form).
- **Student page** — practice chart, every lesson's status with *Approve* / *Mark mastered*, assignments, recordings, parents, report (printable) and messages. Studio admins can choose the student's teacher.
- **Classes** — group students; assignments made to a class reach every member.
- **Assignments** — assign a whole playbook or a single lesson, with an optional due date and practice goal.
- **Review** — listen to submitted recordings, type feedback and/or record a spoken comment, then *Approve lesson*, *Request more practice* or *Comment only*. Student and parents are notified.
- **Reports** — 30-day practice minutes, recordings and lessons completed per student, with CSV export.

## Curriculum (menu → Curriculum)
- **Playbooks** — create a playbook (it starts with an empty draft *1st Edition*) and edit its details. Covers are colour placeholders until artwork is supplied.
- **Editions** — the edition marked *Current* and *Published* is what students see. To revise a book students are already using, *Create edition* → *Copy of 1st Edition*, edit, publish, then *Make current*. Progress stays with the edition each student practiced.
- **Lessons** — add lessons, drag them (or use the arrows) into order and *Save order*; numbers and the unlock chain update automatically. Lessons that students have practiced can't be deleted.
- **Lesson editor** — title, tempo, objective, instructions (one item per line), YouTube/Vimeo video, sheet music pages (PDF, PNG, SVG or MusicXML up to 20 MB, reorderable) and reference audio. **▶ Play sample** beside a MusicXML page plays its notes, as students hear them; for PDF, PNG and SVG pages students hear the first reference audio instead. *Preview as student* shows the lesson exactly as students see it, even for drafts.
- **Schools with access** (platform admins) — grant or revoke a playbook for a studio. Phase 3 subscriptions will do this automatically.

## Subscriptions (menu → Accounts & billing, platform admins only)
Billing runs through Stripe when `STRIPE_SECRET_KEY` is set (a badge at the top of the admin area shows *test mode* or *live*). Without it, every action below still works and is recorded in the account's billing history, but no money moves: charges and refunds have to be handled by hand.

- **Subscription levels** (`/admin/plans`) — create and edit levels: name, account type, rank (lowest to highest, decides upgrade vs downgrade), monthly and optional annual price, student seats, storage, features, and whether the level is offered, self-service and shown on the public pricing section. With Stripe connected each level becomes a Stripe Product; a price change creates a new Stripe Price and archives the old one. **Existing subscribers keep the price they're on** until their plan changes. Levels in use can't be deleted; untick *Offered* to retire one.
- **Accounts** (`/admin/accounts`) — search by account name or member email, then open an account to:
  - **Change level** — any level, monthly or annual, with or without proration. Moving to a teacher, studio or school level gives the plan owner (the person who signed up) the matching teaching roles. Downgrades are blocked if the account has more students than the new level allows.
  - **Comp** — free access with an optional end date and a reason. On Stripe, billing is paused (invoices voided) until the end date. *End comp now* resumes normal billing.
  - **Cancel and refund** — immediately or at the end of the billing period, with no refund, a full refund of the last payment, or a partial refund of any amount up to it. On Stripe the refund is issued to the customer's card. Cancelling ends the account's playbook access (at once, or at period end).
  - **Link to Stripe** — attach an existing Stripe subscription (`sub_…`) to an account.
  - **Billing history** — every plan change, comp, cancellation and refund, with who did it.

## Customers: upgrade or downgrade (My account → My plan)
The account owner (the person who signed up, or a studio administrator) can switch between any offered, self-service level, monthly or yearly. They see a prorated preview first: credit for unused time on the current plan, the charge for the rest of the period on the new one, and the total due now or credited. During a free trial or while comped there is no charge. Comped and cancelled accounts can't change plans themselves.

## Audit log
Sign-ins, signups, recording uploads/submissions/deletions, completions, reviews, settings and curriculum changes are written to the `AuditLog` table.
