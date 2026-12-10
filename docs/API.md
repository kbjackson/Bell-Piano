# API reference

All endpoints require a signed-in session cookie (Auth.js) unless noted. The active tenant is taken from the session (and the `bp_tenant` cookie, validated against the user's memberships) — clients never send a tenant id. Errors return `{ "error": string }` with an HTTP status.

## Auth
- `GET|POST /api/auth/*` — Auth.js (credentials provider). Sign-in is rate-limited per email (10 / 15 min).

## Progress
`POST /api/progress` — student only. Body (JSON), one of:
| action | fields | effect |
| --- | --- | --- |
| `open` | `lessonId` | Marks In Progress, stores resume position |
| `notes` | `lessonId`, `notes` (≤10 000 chars) | Saves practice notes |
| `time` | `lessonId`, `seconds` (1–600) | Adds practice time; logs a daily `PracticeSession` |
| `complete` | `lessonId` | `COMPLETED`, or `TEACHER_REVIEW_REQUIRED` if the tenant requires approval |
| `uncomplete` | `lessonId` | Back to `PRACTICED` |

Returns `{ status, practiceSeconds }`. The lesson must belong to a published playbook the tenant is entitled to.

## Recordings
- `POST /api/recordings` — student only, `multipart/form-data`: `file` (audio/webm|mp4|ogg|mpeg|wav|aac, ≤ 50 MB), `lessonId`, `durationSec`. Checks the tenant storage quota. Returns `201 { id, createdAt, durationSec, status }`. Rate-limited to 30 uploads/hour/user.
- `PATCH /api/recordings/:id` — owner only. `{ "action": "submit" }` → submits to teacher(s), notifies them.
- `DELETE /api/recordings/:id` — owner only. Soft-deletes the record and removes the stored object.
- `GET /api/recordings/:id/audio` — owner, teachers/admins in the same tenant, or a linked guardian. Streams with HTTP range support (local storage) or 302-redirects to a presigned URL valid for `SIGNED_URL_TTL_SECONDS` (R2). `Cache-Control: private, no-store`.

## Curriculum assets
- `GET /api/sheet/:id` — sheet music asset (MusicXML, PDF, SVG, PNG) for entitled tenants (curriculum managers can preview drafts). SVGs are served with a no-script CSP.
- `GET /api/reference/:id` — reference performance audio (same rules).

## Teacher feedback
- `POST /api/feedback` — teacher, studio admin or super admin who manages the student. `multipart/form-data`: `body` (≤ 4 000 chars), optional `audio` (spoken feedback, ≤ 50 MB), `recordingId`, and `decision` = `approve` | `more` | `comment`. `approve` marks the lesson Teacher Approved; `more` sets Needs More Practice. The student and linked guardians are notified.
- `GET /api/feedback/:id/audio` — the student, linked guardians, and the student's teachers/admins.
- `GET /api/teach/reports.csv` — CSV of the teacher's students (30-day practice minutes, days practiced, recordings, lessons completed/started, total minutes). Cells are formula-injection safe.

## Curriculum editor (curriculum managers and super admins)
- `POST /api/curriculum/assets` — `multipart/form-data`: `kind` = `sheet` | `audio`, `lessonId`, `file`, optional `title`. Sheet files are identified by their content (PDF, PNG, SVG, uncompressed MusicXML; ≤ 20 MB), not by extension; SVGs with scripts or external links are refused. Audio ≤ 50 MB.
- `PATCH /api/curriculum/assets/:id` — `{ "dir": "up" | "down" }` reorders a sheet page.
- `DELETE /api/curriculum/assets/:id?type=sheet|audio` — removes the asset (the stored file is deleted once nothing else references it).
- `PUT /api/curriculum/editions/:id/order` — `{ "lessonIds": [...] }`, a permutation of the edition's lessons. Renumbers lessons 1..n and rebuilds the unlock chain.

## Tenants
- `POST /api/tenant/switch` — `{ tenantId }`; must be one of the user's memberships.

## Health
- `GET /api/health` — public. `200 { ok: true }` when the database is reachable.

## Server actions
Each re-checks role permissions (`src/lib/roles.ts`) and tenant ownership server-side and writes an audit log entry.
- `src/app/(site)/dashboard/actions.ts` — `updateTenantSettings`, `giveConsent` (guardian).
- `src/app/(site)/teach/actions.ts` — invitations (`inviteAction`, `revokeInvitation`), classes, assignments, `updateStudent`, `approveProgress`, `assignTeacher`.
- `src/app/(site)/curriculum/actions.ts` — playbooks, editions (create/clone, publish, unpublish, archive, make current), lessons (add, edit, delete), `grantEntitlement` (super admin).
- `src/app/(site)/invite/[token]` and `messages/[studentId]` — accepting invitations and sending messages.
