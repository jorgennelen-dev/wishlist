# Jorgen’s Wishlist 2026

A mobile-first shared wishlist. Visitors open the link, tap **Reserve**, type their name, and every other visitor sees the gift as taken within a second. No accounts for visitors. The owner manages everything from `/admin/`.

| | |
|---|---|
| Website | https://jorgennelen-dev.github.io/wishlist/ |
| Owner area | https://jorgennelen-dev.github.io/wishlist/admin/ |
| Database | Supabase project `jorgens-wishlist-2026` (ref `apoyepidxjvntdjzfrcc`, region eu-west-3 Paris, Free plan) |
| Hosting | GitHub Pages, built and deployed by GitHub Actions on every push to `main` |

---

## Managing the wishlist (owner)

1. Open `/admin/` and sign in with the owner email and password. The browser stays signed in.
2. **Account** tab → change the password the first time you sign in.
3. Go back to the wishlist itself: while signed in it shows **Owner mode**.
   - **Add gift** (round button, bottom right): photo, name, category chip. Everything else is optional. **Add and start another** keeps the form open for the next one.
   - **Edit** / **Remove** sit on every card. Remove asks once and offers **Undo** right after. Undo also brings back the reservation and its release code. Removed gifts stay in a server-side trash (`gift_trash`) for 30 days.
   - Photos: **Choose photo** opens the camera or gallery on a phone. The photo is shrunk to 1400 px and stored in the Supabase Storage bucket `gift-photos`. **Paste photo link** works too.
   - An empty **Where to buy** links to a shopping search for the gift’s name.
   - **Gift ideas** (once switched on, see below): visitors tap **Suggest a gift**; you get an email and an **Ideas** tab in `/admin/`. **Accept** opens Add gift pre-filled; **Deny** files it away (**Reconsider** brings it back).
4. **Gifts** tab in `/admin/` does the same from a list with thumbnails and a search box.
   - Removing a gift also removes its reservation.
   - **Categories** → **Rename** renames a category on every gift at once. Renaming to an existing name merges the two.
4. **Reserved** tab
   - Every reservation with name and time.
   - **Release** frees one gift. **Reset all reservations** frees everything (confirmation required).

Every change appears live for visitors who have the site open.

> You will see who reserved what. If you want to be surprised, don’t open the Reserved tab.

### Recommended one-time hardening (Supabase dashboard, 1 minute)

Authentication → Sign In / Providers → turn off **Allow new users to sign up**. Visitors never need accounts, and only the owner account is listed as admin anyway, so this only stops strangers from creating useless accounts.

---

## How reservations work

- `reserve_gift(gift_id, name)` inserts into `reservations`, whose primary key is `gift_id`. Postgres serialises simultaneous attempts on that key: the first wins, everyone else gets `already_reserved` with the winner’s name. Tested with 30 simultaneous requests: exactly one succeeds.
- The winner receives an 8-character release code (`ABCD-EFGH`). The browser remembers it, so releasing from the same phone is one tap. From another device the code is needed. Codes are stored only as bcrypt hashes in `reservation_secrets`, which no client can read.
- Visitors cannot insert, update or delete rows directly (Row Level Security + revoked privileges). They can only call the two functions above.
- Gift edits and reservation resets require a signed-in user listed in `public.admins`.
- Live sync: Supabase Realtime pushes every change on `gifts` and `reservations`; the page also refreshes when it comes back to the foreground or the network returns, and polls every 45 s as a fallback.

Schema, policies and functions: [`supabase/migrations/20261201150000_wishlist_schema.sql`](supabase/migrations/20261201150000_wishlist_schema.sql).
Initial 48 gifts: [`supabase/migrations/20261201150100_seed_gifts.sql`](supabase/migrations/20261201150100_seed_gifts.sql).
Photo uploads (owner-only bucket): [`supabase/migrations/20261201190000_gift_photos_bucket.sql`](supabase/migrations/20261201190000_gift_photos_bucket.sql).
Not yet applied to the live database (waiting for approval): `20261201200000_gift_trash_undo.sql` (Undo that restores reservations), `20261201201000_gift_suggestions.sql` and `20261201202000_suggestion_email.sql`. After applying them, set `SUGGESTIONS_LIVE = true` in `src/lib/features.ts` and store the notification address with `insert into private.settings (key, value) values ('notify_email', '…')`. The first suggestion triggers FormSubmit’s one-time “Activate form” email.
Starter photos: 30 product photos from Wikimedia Commons ([`20261201190100_gift_photos_seed.sql`](supabase/migrations/20261201190100_gift_photos_seed.sql)); attribution in [`src/lib/photoCredits.ts`](src/lib/photoCredits.ts), shown on the site under **Photo credits**.

---

## Stack

React 19 · TypeScript · Tailwind CSS 4 · Vite 8 · Supabase (Postgres, Row Level Security, Realtime, Auth)

```
index.html, admin/index.html   two entry points (visitor page / owner area)
src/App.tsx                    visitor page
src/admin/AdminApp.tsx         owner area
src/hooks/useWishlist.ts       loading + realtime sync
src/components/                cards, dialogs, toolbar, header
supabase/migrations/           database schema and seed
tests/api.test.mjs             security + concurrency tests against the API
tests/e2e.test.mjs             two-phone browser test (Playwright)
.github/workflows/deploy.yml   build + deploy to GitHub Pages
.github/workflows/keepalive.yml  stops Supabase’s inactivity pause
```

### Configuration

The build reads two **public** values from `.env.production`:

```
VITE_SUPABASE_URL=https://apoyepidxjvntdjzfrcc.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
```

Both are meant to be public (they end up in the browser either way). No secret or service-role key exists anywhere in this repository or in GitHub settings.

### Local development

```bash
npm install
npx supabase start            # local Postgres + API + Realtime + Auth (Docker)
npx supabase db reset         # applies migrations + 48 gifts
cp .env.example .env.local    # fill with the values `supabase start` prints
npm run dev
```

### Tests

```bash
# API security + 30-way concurrency (safe against production; cleans up after itself)
SUPABASE_URL=… SUPABASE_PUBLISHABLE_KEY=… npm run test:api

# Two phones (iPhone 13 + Pixel 7) in separate sessions, realtime sync,
# simultaneous taps, wrong codes, refresh persistence, 320 px layout
BASE_URL=http://localhost:4173/ SUPABASE_URL=… SUPABASE_PUBLISHABLE_KEY=… npm run test:e2e
```

Add `SUPABASE_SECRET_KEY` (local stack only) to include the admin tests.

---

## Hosting choice

| | Static hosting free tier | Fit for this app |
|---|---|---|
| **Cloudflare Pages** | Unlimited bandwidth and requests, 500 builds/month, commercial use allowed, no card | Best raw limits. Needs a Cloudflare account and an API token or dashboard Git setup. |
| **GitHub Pages** (chosen) | 100 GB/month soft bandwidth, 1 GB site, public repo on the free plan, no card | Already have the account; the same repo runs the build and the keep-alive job. The site is ~230 KB per first visit, so 100 GB ≈ 400,000 visits/month. |
| **Vercel Hobby** | 100 GB transfer, non-commercial use only | Works, but no advantage here. |
| **Netlify Free** | 300 credits/month hard cap; a production deploy costs 15 credits, bandwidth 20 credits/GB; site pauses when credits run out | Weakest fit. |

Database: **Supabase Free** (no card): 500 MB database, 5 GB egress/month, 200 concurrent realtime connections, 2 million realtime messages/month, 2 active projects. Alternatives considered: Firebase Spark (no inactivity pause, but no SQL constraints or row-level policies of this kind), Cloudflare D1 (no realtime), Neon (no realtime).

The build uses relative paths, so the same `dist/` folder deploys unchanged to Cloudflare Pages or Netlify (build command `npm run build`, output `dist`).

## Free-tier limits that matter

| Limit | What it means here |
|---|---|
| Supabase pauses a free project after ~7 days with too little database activity | Prevented by `keepalive.yml` (reads one row every 2 days). If it ever pauses: Supabase emails a warning first; restore from the dashboard with **Resume project** (data is kept). |
| GitHub disables scheduled workflows after 60 days without repo activity | The keep-alive job re-enables itself each run. |
| Supabase: 200 simultaneous live connections | 200 people with the page open at the same moment. Beyond that, new visitors still load and reserve; they just get updates on refresh/focus instead of instantly. |
| Supabase: 5 GB egress/month | Each page load transfers ~15 KB of data. |
| Supabase: 2 active free projects per account | This is one of them. |
| GitHub Pages: repository must be public on the free plan | Contains code and gift names only. Reservations and names live in the database, not the repo. |
| Supabase built-in email is rate-limited | Only matters for password-reset emails; changing the password while signed in needs no email. |

Cost: €0/month at personal-wishlist scale.
