# Bell Piano™

**Learn. Practice. Record. Master.**

A multi-tenant piano education SaaS for **Susan Staples Bell Music Company**: an interactive digital piano method book with sheet music, guided lesson instructions, in-browser practice recording, progress tracking, and teacher review.

> **Status: Phase 2 (teacher & curriculum tools).** All sheet music, the logo, brand colours, pricing and welcome copy are **placeholders**. See [docs/PLACEHOLDERS.md](docs/PLACEHOLDERS.md).

## Stack

Next.js 15 (App Router, TypeScript) · React 19 · Tailwind CSS 4 · PostgreSQL 16 + Prisma 6 · Auth.js v5 · MediaRecorder + Web Audio · OpenSheetMusicDisplay (MusicXML) · PDF.js · S3-compatible storage (Cloudflare R2) · Docker + NGINX · Cloudflare.

## What's in Phase 1

- Branded landing page (welcome, 9-step learning process, practice schedule, mic test, skill levels, library, plans)
- Email/password sign-in, self-service student signup with a 14-day trial
- Multi-tenancy: every learning record carries `tenantId`, resolved server-side from the session; publisher curriculum is shared via entitlements
- Six roles: Platform Super Admin, Studio Admin, Teacher, Student, Parent/Guardian, Curriculum Manager
- **Bell Piano Foundations** playbook: 20 lessons with instructions and original placeholder exercises (MusicXML)
- Interactive lesson studio: sheet viewer (zoom, fit width/page, focus/full-screen), instructions popup, recorder (mic select, level meter, start/pause/resume/stop, preview, save, delete, submit, multiple attempts), metronome, practice timer, notes, teacher feedback, previous/complete/next, sequential unlocking, resume-where-you-left-off
- Dashboards: student (progress, streaks, badges, recordings, assignments, feedback), teacher (roster, review recordings, approve/request more practice), guardian, studio admin (settings, seats, storage), curriculum (publish/unpublish), platform (tenants)
- Private recordings (authenticated, tenant-checked streaming; presigned URLs on R2), audit log, rate limiting, security headers

## What's in Phase 2

- **Teach** area: student roster and invitations (email or copy link, seat-limited), classes, playbook/lesson assignments with due dates, per-student page with practice chart, approvals and teacher assignment
- Recording review with written **and recorded spoken** feedback; approve / request more practice / comment
- Student, class and studio reports (printable) with CSV export
- Parent/guardian invitations, consent before a minor's recordings are saved, family report, teacher–family messages, in-app notifications
- **Curriculum editor**: playbooks, editions (clone, publish, unpublish, archive, make current), lessons, drag-and-drop ordering, sheet music (PDF/PNG/SVG/MusicXML, content-sniffed) and reference audio uploads, student-view preview, studio access grants

## Quick start (development)

```bash
cp .env.example .env            # set DATABASE_URL, AUTH_SECRET; STORAGE_DRIVER=local
npm install
npx prisma migrate dev
npm run db:seed                 # demo tenants, users and the 20 lessons
npm run dev                     # http://localhost:3000
```

Demo accounts (password `BellPiano!2026`): `student@`, `teacher@`, `parent@`, `studio@`, `solo@`, `curriculum@`, `admin@bellpiano.test`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` / `lint` | TypeScript / ESLint |
| `npm run db:migrate` | Apply migrations (production) |
| `npm run db:seed` | Seed demo content |
| `node e2e/smoke.mjs` | Browser smoke test (see file header) |

## Documentation

- [Deployment (Docker, NGINX, Cloudflare, xCloud VPS)](docs/DEPLOYMENT.md)
- [Backup & recovery](docs/BACKUP.md)
- [API reference](docs/API.md)
- [Administrator guide](docs/ADMIN_GUIDE.md)
- [User guide](docs/USER_GUIDE.md)
- [Placeholders & roadmap](docs/PLACEHOLDERS.md)

## Project layout

```
prisma/schema.prisma      data model (tenants, roles, curriculum, progress, recordings, billing, audit)
prisma/data/              demo curriculum (replace with publisher content)
src/app/(site)/           pages: landing, auth, dashboard, playbooks, lesson studio, mic test
src/app/api/              route handlers: progress, recordings, sheet assets, tenant switch, health
src/components/lesson/    LessonStudio, SheetViewer, Recorder, Metronome, InstructionsModal
src/lib/                  auth, tenant context, access control, storage, curriculum, MusicXML generator
docker/, docker-compose.yml, Dockerfile, scripts/   deployment and backups
```

© Susan Staples Bell Music Company. All rights reserved.
