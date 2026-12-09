# Placeholders & roadmap

## Placeholders to replace before launch

| Item | Where | Notes |
| --- | --- | --- |
| Bell Piano logo | `src/components/BellLogo.tsx`, `public/icon.svg` | Swap the SVG for the approved logo. Graphics to be supplied by Ken. |
| Brand colours & fonts | `src/app/globals.css` (`@theme`), `src/app/layout.tsx` | Navy `#1f2a44`, brass `#b08d57`, ivory are placeholders. |
| Hero / keyboard illustration | `src/components/KeyboardArt.tsx` | Original SVG placeholder; replace with approved imagery. |
| Playbook covers | `prisma/data/foundations.ts` (`coverColor`), `Playbook.coverUrl` | Solid-colour placeholder covers. Do **not** use third-party book covers. |
| Sheet music | `prisma/data/foundations.ts` | Simple original drills. Replace with publisher-authorised SSB curriculum (PDF/SVG/PNG/MusicXML). |
| Lesson instructions | `prisma/data/foundations.ts` | Draft text; Susan retains editorial control. |
| Welcome message & intro video | `src/app/(site)/page.tsx` | Placeholder quote and video slot. |
| Pricing | `src/lib/plans.ts` | Illustrative only; Stripe price IDs via env. |
| Recording retention policy | — | Not yet defined; deletion is manual (student delete). |
| Contact email on signup page | `src/app/(site)/signup/page.tsx` | `hello@example.com`. |
| ssbmusic.com landing page | `sites/ssbmusic/` | Logo (`favicon.svg`), colours in `styles.css`, coming-soon app names and blurbs, welcome quote. |

## Roadmap

1. **Foundation & MVP** — ✅ this release.
2. **Teacher & curriculum management** — classes, invitations, assignments UI, audio feedback, progress reports, full curriculum editor (uploads to R2, drag-and-drop ordering, previews, editions), guardian consent flows, email (SMTP2Go), MFA (TOTP; schema fields exist).
3. **Commercial launch** — Stripe Billing (checkout, portal, webhooks → `Subscription`/`ContentEntitlement`), promo codes, annual plans, seat enforcement, WooCommerce purchase-to-playbook activation, security testing, retention policy jobs, production deployment.
4. **Intelligent learning** — MIDI input, performance analytics, adaptive learning, AI practice reports.
