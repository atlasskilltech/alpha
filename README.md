# ALPHA Sports Fest (Next.js + TypeScript + Tailwind CSS + MySQL)

The website, CL/ACL portal, entry passes, leaderboard and organiser portal of ALPHA Sports Fest, rebuilt
from the original Flask app as a Next.js (App Router) + TypeScript app.

The design, colours and animations are the same as the original site:

- **Markup:** every page renders the original HTML as JSX, with the same classes and ids.
- **Styles:** `src/app/alpha.css` is the original `style.css` + `fonts.css`, unchanged. Tailwind CSS is
  loaded without its reset (preflight), so it can be used for new work without changing how the original
  pages look. The site colours and fonts are also Tailwind theme tokens (`bg-bg`, `text-cyan`, `font-display`, …).
- **Animations:** the original scripts (intro, bookshelf, 3D countdown cubes, particles, cursor, tilt,
  page curtain, celebration, QR scanner…) are ported to TypeScript in `src/legacy/`. Each runs once its
  page is on screen and is cleaned up when you leave the page.

The backend is part of the same app: every `/api/...` endpoint of the original Flask `app.py` is in
`src/server/routes.ts`, with the same rules, messages and JSON, and the data is kept in MySQL.

## Requirements

- Node.js 18 or newer
- A MySQL database

## Run it

Put the database settings in `.env` (see `.env.example`): `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`,
`DB_NAME`, `DB_CONNECTION_LIMIT`, `DB_QUEUE_LIMIT`, `DB_CONNECT_TIMEOUT_MS`.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## Pages

| Page | URL | Original file |
|---|---|---|
| Website (intro video, hero video, countdown, events bookshelf, CL Meet, Legacy, How it works) | `/` | `index.html` + `introVideo.ts` (new), `shelf.js`, `home.js`, `countdown.js`, `fx.js`, `fx2.js`, `cursor.js` |
| How to register | `/register` | `register.html` |
| CL / ACL portal | `/rep` (`/clmeet` → `/rep?event=cl-meet`) | `rep.html` + `rep.js`, `celebrate.js` |
| Entry pass with QR | `/ticket/<token>` | `ticket.html` + `ticket.js` |
| My Events (`/my-tickets` redirects here) | `/my-events` | `my-tickets.html` |
| Live leaderboard | `/leaderboard` | `leaderboard.html` + `leaderboard.js` |
| Sponsorship enquiries (form + contact person; enquiries in `/admin` → Sponsors) | `/sponsors` | new |
| PRNC registration (individual sign-up → own PRNC Code, enter events alone or as team captain, review, final submit; `/admin` → PRNC) | `/prnc` | new |
| Organiser portal | `/admin` | `admin.html` + `admin.js` |

Every page also runs `common.js` (`src/legacy/common.ts`) and `motion.js` (`src/legacy/Motion.tsx`).

## Code layout

```
src/app/              routes (page.tsx files) and global CSS
src/legacy/pages/     the markup of each original page, as React components
src/legacy/*.ts       the original scripts, ported to TypeScript
src/app/api/          one route handler that sends every /api request to src/server/routes.ts
src/server/           backend: routes.ts (all endpoints), db.ts (MySQL pool + tables), session.ts (login
                      cookies), password.ts, notify.ts (email, Google Sheet), sendgrid.ts, prncEmail.ts, music.ts
src/lib/api.ts        every API call goes through here (real backend or preview mode)
src/lib/mock/         preview-mode backend (a port of the Flask rules)
public/static/        fonts, hero video, poster, gallery photos (same paths as the original)
```

## Backend and database

- **Tables** (`events`, `colleges`, `registrations`, `outbox`, `settings`, `paragraphs`, `admin_users`) are created on the
  first request, and the sports list is added. The database user needs CREATE and ALTER rights for that.
- **Logins:** the Super Admin signs in with Google (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
  `GOOGLE_REDIRECT_URI`, redirect path `/auth/google/callback` or `/api/auth/google/callback`). Only active emails in the `admin_users`
  table can sign in; the first Super Admin is added when that table is empty.
- **People and tabs:** the Super Admin manages access in `/admin` → **Access**: add a person by email as
  Super Admin (every tab), Admin (fest staff) or CL / ACL (sets that college's CL/ACL email; they log in at
  `/rep` with the college PIN). Each role starts with its default tabs, and the tabs of any one person can be
  given or taken away there. The server checks every request against that person's tabs, so changes and
  removals apply at once. The Admin Department password starts as `dept@alpha` and is changed in `/admin` → Access.
  CL/ACL log in with their email and the college PIN issued in `/admin` → Colleges. Logins are signed cookies
  (`ALPHA_SECRET`, or a secret generated once and kept in the database).
- **Passwords and PINs** are stored hashed, in the same format as the Flask app (werkzeug `scrypt`).
- **Email** confirmations (QR passes, PRNC Code, PRNC summary) are sent with SendGrid (`SENDGRID_API_KEY`, from
  tech@atlasuniversity.edu.in), or SMTP (`SMTP_*`) when no SendGrid key is set; otherwise they are logged in
  `/admin` → Messages as "not configured". Nothing is sent on WhatsApp.
- **PRNC** (Participant Registration Non-Contingent): an independent system of individual registrations. Any
  number of students of a college register at `/prnc`; each gets their own 4-digit PRNC Code (shown on screen and
  emailed; older 3-digit codes still work) and logs in with email + code. A PRNC enters events themselves, or as
  captain of a team whose players each get their own PRNC record and code. Entries are kept apart from the colleges
  (`alpha_registrations.source='prnc'`, `prnc_id`, `college_id` NULL): CL / ACL never see them and they do not count
  towards "one entry per college". The one-time `prnc_split_v1` migration moved the entries old college PRNCs had
  submitted into their participants' own PRNC records (codes are not emailed by it: `/admin` → PRNC → "Email codes
  not sent yet").
- **CL / ACL** may not take part in any event (CL Meet excepted): an entry whose participant, captain or player has
  the email, phone or verified ID of a college's CL or ACL is refused with "CLs and ACLs are not eligible to
  participate in ALPHA events."; older entries are flagged in `/admin` → Registrations.
- **Music** uploaded in `/admin` → Music goes to `s3://atlas-web-cdn/alpha/music/` when the AWS keys are set,
  otherwise to `data/music/` on the server.
- **Errors:** if the database can't be reached, the API answers `503` with a short message, and the details
  are in the server log (`pm2 logs alpha`).

## Preview mode logins (demo data only)

With `NEXT_PUBLIC_PREVIEW_MODE=1` the site runs without a server: the same API is answered in the browser
from demo data (`src/lib/mock/server.ts`, kept in localStorage).


| Who | Login |
|---|---|
| Super Admin | password `alpha@admin` |
| Admin Department | password `dept@alpha` |
| CL (Atlas SkillTech University) | `cl@atlas.demo`, PIN `246810` |
| ACL (Northpoint College) | `acl@northpoint.demo`, PIN `135790` |

To try registering, log in to `/admin` → Events → **Open all registrations** first.
To start over, clear the browser's site data (localStorage key `alpha.preview.db.v2`).

## API on another address

The API is served by this app under `/api`. To use another address, set `NEXT_PUBLIC_API_BASE`; that server
must allow CORS with credentials for the site's address, since logins use cookies.

## Media (S3)

The hero videos, poster and gallery photos are served from S3, from `s3://atlas-web-cdn/alpha/media/`.

- **Upload:** `npm run build` first runs `scripts/upload-to-s3.mjs`, which uploads every file in
  `public/static/media/` that is new or changed. You can also run it by hand: `npm run upload:media`
  (`npm run upload:media -- --dry-run` only lists). It needs `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`
  in `.env`; bucket and region default to `atlas-web-cdn` / `ap-south-1` (see `.env.example`).
- **Website:** pages load the files straight from S3, e.g.
  `https://atlas-web-cdn.s3.ap-south-1.amazonaws.com/alpha/media/hero-desktop.mp4` (`src/lib/media.ts`).
  The `alpha/*` files must be publicly readable. `NEXT_PUBLIC_MEDIA_BASE` can point to another address
  (e.g. CloudFront) for the same files.
- **Change a video or photo:** replace the file in `public/static/media/` (same name), then build (or run
  `npm run upload:media`). Browsers may keep the old file for up to a day.

The AWS key needs `s3:PutObject` and `s3:GetObject` (to skip unchanged files) on `atlas-web-cdn/alpha/*`. Fonts stay on the site
(fonts from another domain need CORS). Intro music is uploaded from the organiser portal (Music).
