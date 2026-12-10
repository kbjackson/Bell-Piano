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
- **Lesson editor** — title, tempo, objective, instructions (one item per line), YouTube/Vimeo video, sheet music pages (PDF, PNG, SVG or MusicXML up to 20 MB, reorderable) and reference audio. *Preview as student* shows the lesson exactly as students see it, even for drafts.
- **Schools with access** (platform admins) — grant or revoke a playbook for a studio. Phase 3 subscriptions will do this automatically.

## Audit log
Sign-ins, signups, recording uploads/submissions/deletions, completions, reviews, settings and curriculum changes are written to the `AuditLog` table.
