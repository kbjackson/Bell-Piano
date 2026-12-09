# Administrator guide

## Roles
| Role | Can |
| --- | --- |
| Platform Super Administrator | See all tenants; manage curriculum; full access |
| Studio Administrator | Studio settings, see all studio students, review recordings |
| Music Teacher | See assigned students, review recordings, approve lessons |
| Student | Practice, record, submit, track progress |
| Parent / Guardian | View linked children's progress and practice time |
| Curriculum Manager (SSB staff) | Publish/unpublish playbook editions |

## Studio settings (Dashboard → Studio administration)
- **Studio display name** — shown next to Bell Piano for co-branding.
- **Require teacher approval** — when on, “Mark as completed” sets *Teacher Review Required* until a teacher approves.

## Reviewing recordings (Dashboard → Recordings to review)
Listen, write feedback, then choose **Approve lesson**, **Request more practice**, or **Comment only**. The student is notified and sees feedback on their dashboard and in the lesson.

## Curriculum (Dashboard → Curriculum)
Publish or unpublish playbook editions. Only published, current editions appear to students, and only for tenants with a content entitlement. Adding new playbooks currently uses the seed format in `prisma/data/`; the full editor arrives in Phase 2.

## Adding a studio (Phase 1, manual)
Until self-service studio onboarding ships, create tenants and memberships with the seed script pattern in `prisma/seed.ts` or via `npx prisma studio`.

## Audit log
Sign-ins, signups, recording uploads/submissions/deletions, completions, reviews, settings and curriculum changes are written to the `AuditLog` table.
