# ALPHA Sports Fest · Frontend (Next.js + TypeScript + Tailwind CSS)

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

The backend and database are not connected yet. Until they are, the site runs in **preview mode**: the
same API is answered in the browser from demo data (`src/lib/mock/server.ts`, kept in localStorage).
Like the live site today, every event starts as "Coming Soon" and there are no registrations.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## Pages

| Page | URL | Original file |
|---|---|---|
| Website (intro, hero video, countdown, events bookshelf, CL Meet, Legacy, How it works) | `/` | `index.html` + `intro.js`, `shelf.js`, `home.js`, `countdown.js`, `fx.js`, `fx2.js`, `cursor.js` |
| How to register | `/register` | `register.html` |
| CL / ACL portal | `/rep` (`/clmeet` → `/rep?event=cl-meet`) | `rep.html` + `rep.js`, `celebrate.js` |
| Entry pass with QR | `/ticket/<token>` | `ticket.html` + `ticket.js` |
| My Events (`/my-tickets` redirects here) | `/my-events` | `my-tickets.html` |
| Live leaderboard | `/leaderboard` | `leaderboard.html` + `leaderboard.js` |
| Organiser portal | `/admin` | `admin.html` + `admin.js` |

Every page also runs `common.js` (`src/legacy/common.ts`) and `motion.js` (`src/legacy/Motion.tsx`).

## Code layout

```
src/app/              routes (page.tsx files) and global CSS
src/legacy/pages/     the markup of each original page, as React components
src/legacy/*.ts       the original scripts, ported to TypeScript
src/lib/api.ts        every API call goes through here (real backend or preview mode)
src/lib/mock/         preview-mode backend (a port of the Flask rules)
public/static/        fonts, hero video, poster, gallery photos (same paths as the original)
```

## Preview mode logins (demo data only)

| Who | Login |
|---|---|
| Super Admin | password `alpha@admin` |
| Admin Department | password `dept@alpha` |
| CL (Atlas SkillTech University) | `cl@atlas.demo`, PIN `246810` |
| ACL (Northpoint College) | `acl@northpoint.demo`, PIN `135790` |

To try registering, log in to `/admin` → Events → **Open all registrations** first.
To start over, clear the browser's site data (localStorage key `alpha.preview.db.v2`).

## Connecting the backend later

Set `NEXT_PUBLIC_API_BASE` (see `.env.example`) and the site calls the real server instead of the demo
data. The backend must provide the same endpoints and JSON as the original Flask app (`/api/events`,
`/api/rep/*`, `/api/admin/*`, …). The expected shapes are in `src/lib/types.ts`, and
`src/lib/mock/server.ts` is a working reference of every rule.

- Logins use cookies, so requests are sent with `credentials: "include"`. A backend on another domain must
  allow CORS with credentials for the site's address.
- Music upload is `multipart/form-data` with a `file` field to `POST /api/admin/music`.
- `GET /api/admin/export.csv` and `/api/admin/backup.json` return file contents.

## Media (S3)

The hero videos, poster and gallery photos are in `public/static/media/`. They can be served from S3,
from the folder `alpha/media/` in the bucket:

1. Put the AWS values in `.env` (see `.env.example`): `AWS_S3_BUCKET=atlas-web-cdn`, `AWS_S3_REGION=ap-south-1`,
   `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`.
2. Upload: `npm run upload:media` (`-- --dry-run` to only list). Only new or changed files are uploaded.
3. Make sure the files can be opened in a browser, e.g.
   https://atlas-web-cdn.s3.ap-south-1.amazonaws.com/alpha/media/hero-poster.jpg (the bucket needs public read
   for `alpha/*`, or a CloudFront address in front of it).
4. Add `NEXT_PUBLIC_MEDIA_BASE=https://atlas-web-cdn.s3.ap-south-1.amazonaws.com/alpha` to `.env` and rebuild
   (`npm run build`). Without it the site serves the files itself.

To change a video or photo, replace the file in `public/static/media/` with one of the same name and upload again.
Fonts stay on the site (fonts from another domain need CORS). Intro music is uploaded from the organiser portal (Music).
