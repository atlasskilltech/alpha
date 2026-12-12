# ALPHA Sports Fest · Frontend (Next.js + TypeScript + Tailwind CSS)

This is the website, CL/ACL portal, entry passes, leaderboard and organiser portal of ALPHA Sports Fest,
rebuilt from the original Flask app as a Next.js app. Styling uses Tailwind utility classes only.
`src/app/globals.css` holds the Tailwind theme (colours, fonts, animations) and no component styles.

The backend and database are not connected yet. Until they are, the site runs in **preview mode** on
demo data kept in your browser, so every page and button can be tried.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## Pages

| Page | URL | Who |
|---|---|---|
| Website (intro, hero video, countdown, events bookshelf, CL Meet, Legacy, How it works) | `/` | Everyone |
| Register (explains that the CL/ACL registers participants) | `/register?event=football` | Participants |
| CL / ACL portal: sign up, log in, register participants and teams, list, WhatsApp, resend, delete | `/rep` | CL / ACL |
| Entry pass with QR, download, print, share | `/ticket/<token>` | Participant |
| My Events (`/my-tickets` redirects here) | `/my-events` | Participant / CL / ACL |
| Live leaderboard + find my position | `/leaderboard` | Everyone |
| Organiser portal | `/admin` | Super Admin, Admin Department |
| CL Meet shortcut | `/clmeet` → `/rep?event=cl-meet` | CL / ACL |

## Preview mode logins (demo data only)

| Who | Login |
|---|---|
| Super Admin | password `alpha@admin` |
| Admin Department | password `dept@alpha` |
| CL (Atlas SkillTech University) | `cl@atlas.demo`, PIN `246810` |
| ACL (Northpoint College) | `acl@northpoint.demo`, PIN `135790` |

Admin portal → Access → **Reset demo data** restores the starting data.

## Connecting the backend later

All requests go through `src/lib/api.ts`. Set `NEXT_PUBLIC_API_BASE` (see `.env.example`) and the site
calls the real server instead of the demo data. The backend must provide the same endpoints and JSON as the
original Flask app (`/api/events`, `/api/rep/*`, `/api/admin/*`, …). The expected shapes are in
`src/lib/types.ts`, and `src/lib/mock/server.ts` is a working reference of every rule (validation,
team sizes, CL Meet pairing, check-in codes, ranking).

- Logins use cookies, so requests are sent with `credentials: "include"`. A backend on another domain must
  allow CORS with credentials for the site's address.
- Music upload is `multipart/form-data` with a `file` field to `POST /api/admin/music`.
- `GET /api/admin/export.csv` and `/api/admin/backup.json` return file contents.

## Media

See `public/media/README.md` for the hero video, aftermovie and gallery photo files.
