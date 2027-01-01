# Placeholders & roadmap

## Placeholders to replace before launch

| Item | Where | Notes |
| --- | --- | --- |
| ~~Logo~~ | `src/components/BellLogo.tsx`, `src/assets/brand/` | **Done (Dec 2026):** Bell Piano Academy logo supplied by Ken (full logo + round seal; seal is the favicon). |
| Brand colours & fonts | `src/app/globals.css` (`@theme`), `src/app/layout.tsx` | Navy `#1f2a44`, brass `#b08d57`, ivory are placeholders. |
| Hero / keyboard illustration | `src/components/KeyboardArt.tsx`, `src/assets/keyboard*.webp` | ✅ Replaced with Ken's gold-trimmed keyboard graphic (Dec 2026). |
| Playbook covers | `src/components/PlaybookCover.tsx`, `src/assets/covers/` | ✅ Ken's cover art for Foundations, Discovery, Mastery and Performance (Dec 2026). New playbooks fall back to a colour card until art is added to `PlaybookCover.tsx`. Do **not** use third-party book covers. |
| Sheet music | `prisma/data/foundations-pieces.ts`, `prisma/data/foundations.ts` | 19 public domain pieces and 1 original, one per Foundations lesson, plus the original drills as page 2. Sources: [SHEET_MUSIC_SOURCES.md](SHEET_MUSIC_SOURCES.md). Needs Susan's review; replace with SSB curriculum as it arrives. |
| Lesson instructions | `prisma/data/foundations.ts` | Draft text; Susan retains editorial control. |
| Welcome message & intro video | `src/app/(site)/page.tsx` | Placeholder quote and video slot. |
| Pricing | Admin → Subscription levels (`/admin/plans`); starting values in the `20261210080000_subscription_management` migration | Illustrative only: Individual $9.99, Family $19.99, Teacher $39.99, Studio $99.99 per month; annual = 10× monthly; School = contact us. Change them in the admin screen. |
| Recording retention policy | — | Not yet defined; deletion is manual (student delete). |
| Invitation & notification emails | `src/lib/invitations.ts`, `src/lib/mailer.ts` | Plain placeholder wording. Sent only once SMTP settings exist; otherwise teachers copy the link. |
| Contact email on signup page | `src/app/(site)/signup/page.tsx` | `hello@example.com`. |
| ssbmusic.com landing page | `sites/ssbmusic/` | Colours in `styles.css`, coming-soon app names and blurbs, welcome quote. |

## Roadmap

1. **Foundation & MVP** — ✅ live.
2. **Teacher & curriculum management** — ✅ classes, invitations, assignments, written and spoken feedback, messages, progress reports (print + CSV), full curriculum editor (uploads, drag-and-drop ordering, previews, editions, publish), guardian consent and reports, email via SMTP2Go when configured.
3. **Commercial launch** — MFA (TOTP; schema fields exist), Stripe Billing (checkout, portal, webhooks → `Subscription`/`ContentEntitlement`), promo codes, annual plans, seat enforcement, WooCommerce purchase-to-playbook activation, security testing, retention policy jobs, production deployment.
4. **Intelligent learning** — MIDI input, performance analytics, adaptive learning, AI practice reports.
