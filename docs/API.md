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
- `GET /api/sheet/:id` — sheet music asset (MusicXML, PDF, SVG, PNG) for entitled tenants (curriculum managers can preview drafts).
- `GET /api/reference/:id` — reference performance audio.

## Tenants
- `POST /api/tenant/switch` — `{ tenantId }`; must be one of the user's memberships.

## Health
- `GET /api/health` — public. `200 { ok: true }` when the database is reachable.

## Server actions (dashboard)
`reviewRecording`, `approveLesson`, `updateTenantSettings`, `setEditionStatus` in `src/app/(site)/dashboard/actions.ts` — each re-checks role permissions (`src/lib/roles.ts`) and tenant ownership server-side and writes an audit log entry.
