# MAHANDI TECH SUPPLIERS

Luxury, mobile-first commerce for iPhone and Samsung Galaxy devices, built for a Mombasa dealership serving Kenya,
Uganda, Rwanda, Tanzania, Zambia, Zimbabwe, Malawi, and worldwide USD delivery.

**Assisted checkout only.** No card processing happens on this site. Every order creates a uniquely referenced intent
(`MTS-ORD-...`) and then hands the customer to a verified WhatsApp thread, phone call or pre-addressed email.

**Delivery.** Same-day across Mombasa for confirmed orders before 15:00 EAT, and **within 24 hours** to Kenya, Uganda,
Rwanda, Tanzania, Zambia, Zimbabwe and Malawi. Rest-of-world orders travel by DHL Express or FedEx Courier Services and
typically arrive in 2–5 business days — the only exception to the 24-hour rule. Delivery is currently free on all orders,
and each device ships with a tempered glass screen protector and a protective back cover at no charge. These facts live in
one place — `LOGISTICS` in `src/lib/constants.ts` — and are rendered from there everywhere delivery or offers are
mentioned, so prices, checkout, the courier table, product pages, the terms, the FAQ, the AI concierge and the WhatsApp
summaries cannot drift apart. `src/lib/reviews.test.ts` fails the build if any seeded review or country contradicts it.

**Operator guides:** [admin access & the AI concierge](docs/admin-and-chatbot.md) ·
[email confirmation, Google sign-in & sign-up](docs/google-auth-setup.md) ·
[domain, branded email & WhatsApp updates](docs/domain-email-whatsapp.md).

---

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 App Router, React 19, strict TypeScript |
| Styling | Tailwind CSS 3 + CSS custom properties, custom luxury design tokens |
| Motion | Framer Motion (scroll-linked sequences, masked reveals, pointer parallax), reduced-motion fallbacks |
| Icons | Lucide |
| Data & auth | Supabase (PostgreSQL, Auth, RLS, Realtime, Storage) |
| AI | Vercel AI SDK with configurable OpenAI or Anthropic provider |
| Charts | Recharts |
| Tests | Vitest (unit) + Playwright (E2E, desktop and mobile) |
| Hosting | Vercel, with cron for FX refresh and alert queue generation |

## Quick start

```bash
npm install --legacy-peer-deps
cp .env.example .env.local
npm run dev
```

The app runs fully without Supabase credentials: catalog, geo routing, cart, checkout intents (including PDF invoices),
trade-in and installment flows, alerts, and the AI fallback all work in local memory mode.

Two things intentionally require Supabase:

- **Accounts and the admin command centre** — there is no local login, because role checks must be real. Point the app at
  a Supabase project and promote your user (see *Database*) to open `/admin`.
- **Persistence across requests** — local mode keeps records in the running Node process, which is perfect for review but
  not for production. Serverless instances do not share memory.

```bash
npm run typecheck   # strict TS
npm run lint        # eslint
npm run test        # vitest unit suite (60 tests)
npm run verify:db   # applies every migration to in-process Postgres and asserts it
npm run build       # production build
npm run test:e2e    # playwright (installs browsers on first run)
```

## Architecture

```
src/
  app/                     route segments (storefront, account, admin, API)
    api/                   route handlers: geo, analytics, orders, trade-ins,
                           alerts, reviews, messages, ai/chat, cron
    product/[slug]/        statically generated product pages
    admin/                 role-protected command centre
  components/              ui primitives, layout, motion, product, checkout,
                           account, admin, chat, tools
  lib/
    constants.ts           company details, countries, payment routing, currencies
    currency.ts            conversion, formatting, installments, trade-in valuation
    rates.ts               live FX with last-known-good fallback
    region.ts              server-side country detection
    reference.ts           MTS reference generation and phone normalisation
    validation.ts          zod schemas for every mutation
    whatsapp.ts            message composition for orders, trade-ins, installments
    repository/            persistence layer (Supabase, with in-memory fallback)
    data/                  catalog, media registry
  store/                   zustand cart, wishlist, region context
supabase/migrations/       schema, RLS, reference data, catalog seeds
e2e/                       Playwright coverage
scripts/                   catalog SQL export, device render generator
```

### Pricing model

1. Catalog prices are stored as **USD cents** — one canonical source of truth.
2. `exchange_rates` (or the bundled fallback snapshot) converts to the visitor's currency.
3. An optional basis-point margin (`CURRENCY_MARKUP_BPS`) is applied on top.
4. At checkout the server **re-resolves every variant**, recomputes totals, and stores the FX snapshot on the order,
   so a historical total never drifts. Client-submitted prices are never trusted.

### Country detection

Manual selector (cookie) → signed-in customer's profile country → Vercel `x-vercel-ip-country` (a country outside the seven markets → rest-of-world USD) → default Kenya when no IP country is available.
No third-party IP lookup happens in the request path.

| Market | Currency | Payments |
| --- | --- | --- |
| Kenya | KES | M-Pesa, Mombasa pickup, bank transfer |
| Uganda | UGX | MTN Mobile Money, Airtel Money |
| Rwanda | RWF | MTN Mobile Money, Airtel Money |
| Zambia | ZMW | MTN Mobile Money, Airtel Money |
| Zimbabwe | USD (ZiG reference) | Mukuru, Western Union |
| Malawi | MWK | Western Union |
| Tanzania | TZS | Tigo Pesa, Vodacom M-Pesa |
| Rest of world | USD | Western Union, direct arrangement |

### Checkout contract

`POST /api/orders` accepts the contact block and cart lines, then:

1. Re-resolves each variant and rejects anything unavailable.
2. Computes subtotal, trade-in credit, delivery, and the FX snapshot.
3. Inserts `order_intents` + `order_items` (or an in-memory record in local mode).
4. Returns the reference plus a prefilled WhatsApp URL containing: reference, exact device configuration, local total,
   USD equivalent, country and city, payment method, and purchase option.

`tracking_note` and status changes are written by staff only and mirrored on `/track`.

## Optional approved features

| Feature | Where it lives |
| --- | --- |
| **A** IMEI & warranty certificate workflow | `/trust`, order documentation copy, `product_media.verified`, admin media console |
| **B** PDF pro-forma invoices & order tracking | `/track`, `order_intents.tracking_note`, `order_status_history`; PDF via `pdf-lib` (dependency included) |
| **C** iPhone vs Galaxy comparison | `/compare` side-by-side tool |
| **D** Country shipping & landed-cost estimator | `/shipping` with clearance and insurance bands |
| **E** Price-drop & back-in-stock alerts | `AlertForm` on product pages, `price_alerts`, evaluated by `/api/cron/daily` |
| **F** Expiring reservations & margin guardrails | `reservation_expires_at`, `CURRENCY_MARKUP_BPS`, admin settings |
| **H** Verified reviews, delivery proof, trust centre | `/reviews` slideshow (filter by market), `/trust`, `/admin/reviews` moderation queue, reviewer status lookup |

## Database

```bash
supabase db push          # apply migrations 0001 → 0007
```

- `0001_init.sql` — types, tables, indexes, triggers, RLS policies, seed profiles hook.
- `0002_seed_reference.sql` — currencies, countries, payment methods, store settings.
- `0003_catalog_seed.sql` — products and verified media.
- `0004_variants.sql` — every variant, generated by `npm run db:seed`.
- `0005_reviews_seed.sql` — the original 100 verified reviews across eight markets. Idempotent: keyed on
  `(customer_name, title)` through a partial unique index, so re-running never duplicates the wall.
- `0006_review_workflow.sql` — reviewer email/status columns and the moderation indexes.
- `0007_reviews_refresh.sql` — replaces the 0005 rows with the current 210-review wall and refreshes every country's
  delivery promise, generated by `npm run db:reviews`. Customer submissions (which always carry an order reference and a
  reviewer email) are left untouched, so it is safe to re-run on a live database.

Run `npm run verify:db` before deploying. It applies every migration to a real Postgres (PGlite) in-process and
asserts seed counts, country→currency→payment integrity, SKU uniqueness, review distribution across markets, both
triggers, RLS policy count, and constraint enforcement. This is what caught a duplicate-SKU bug in the generated variant seed.

Every migration is re-runnable — `create ... if not exists`, `create or replace`, `drop ... if exists`, upserts — so
applying the whole set to a database that already has part of it changes nothing. A test in `src/lib/migrations.test.ts`
applies them twice and asserts the row counts do not move.

### If checkout fails in production

`POST /api/orders` answers with a specific message and a `code` (`db_schema_missing`, `db_reference_missing`,
`db_permission_denied`, `db_auth_failed`, `db_conflict`, `db_unavailable`, …). The raw database error stays in the
function logs, prefixed `[mahandi] order creation failed (<code>)`.

To see the state of the database without reading logs:

```
https://<your-domain>/api/health/db?key=<CRON_SECRET>
```

It lists every table the app needs, whether it exists, how many rows it holds, which key the server resolved (name and
shape only — never the key), and with `&write=1` it runs the real order insert and deletes the row again. When a
Postgres connection string is configured it also reports `postgres`: what the database itself holds. A table that is in
`postgres.tables` but not in `tables` means PostgREST's schema cache is stale — reload it from the Supabase dashboard
(API settings → Reload schema). The usual cause of `db_schema_missing` is a Supabase project that was connected but
never had the migrations applied: run them from the SQL editor in order, then reload the health URL until `ok` is `true`.

After applying, promote your own account:

```sql
update profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');
```

## Environment

See `.env.example`. The app reads **both** Supabase naming schemes, so either setup path works:

| Purpose | Vercel Supabase integration | Manual setup |
| --- | --- | --- |
| Project URL | `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL` | `NEXT_PUBLIC_SUPABASE_URL` |
| Public key | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| Secret key | `SUPABASE_SECRET_KEY` | `SUPABASE_SERVICE_ROLE_KEY` |

Resolution order is publishable → anon, service-role → secret. `/admin/settings` shows which variable each value came
from (names only, never secrets) so a misconfiguration is diagnosable from the deployed app.

Required in production beyond Supabase: `CRON_SECRET` (the daily FX and alert job returns 401 without it, and it also
guards `/api/ai/health` and `/api/health/db`), and one AI key — `GROQ_API_KEY`
(recommended, free plan), `OPENAI_API_KEY` or `ANTHROPIC_API_KEY`. `NEXT_PUBLIC_SITE_URL` is recommended: without it the
site falls back to the Vercel production URL for canonical links, the sitemap and reviewer notices. Optional:
`EXCHANGE_RATE_API_URL`, `UPSTASH_REDIS_REST_*` or `KV_REST_API_*`, WhatsApp Business Platform credentials.

## Cron on Vercel Hobby

Hobby plans allow **one cron run per day**, so there is a single scheduled route:

```json
{ "crons": [{ "path": "/api/cron/daily", "schedule": "0 3 * * *" }] }
```

`/api/cron/daily` refreshes FX and evaluates price/stock alerts in one idempotent pass — either step can be skipped
without breaking the other. On Pro, split it back into two routes if you want FX every six hours; `lib/rates.ts`
caches for six hours and always falls back to the last known good snapshot.

## Media policy

Every product image is a local, optimised WebP in `public/images` and is listed in `src/lib/data/media.ts`.
The admin media console reconciles the registry against the catalog so a 404 or invented URL cannot ship silently.
Samsung renders are currently illustrative studio compositions and are flagged `queued` until supplier photography is
uploaded. Replace a file in place, keep the filename, and flip its status to `ready`.

## Reviews

The wall is 210 seeded verified reviews distributed across the eight markets (Kenya 58, Uganda 33, Tanzania 29,
Rwanda 24, Zambia 22, Zimbabwe 22, Malawi 16, international 6) and dated across a seven-month timeline (May 2026 →
December 2026, 29–30 reviews per full month). It is shown in a filterable slideshow on `/reviews`, `/trust` and the home
page: filter by market, click a month on the timeline to read only that month, switch between a timeline mix and newest
first. Autoplay pauses on hover, respects `prefers-reduced-motion`, and has manual controls.

The same data is mirrored into Supabase by `npm run db:reviews`, so the database wall and the static wall agree.

New submissions go to `/admin/reviews` as `pending`. Publishing verifies them, makes them live immediately, and opens a
pre-written WhatsApp message announcing it to the reviewer. Reviewers can check progress at `/reviews` with their order
reference plus the email they submitted.

## Deployment

1. Push this branch to GitHub.
2. Import the repository in Vercel (framework preset: Next.js).
3. Add the environment variables above for Production, Preview, and Development.
4. Deploy. Vercel registers the two cron jobs from `vercel.json`.
5. In Supabase → Authentication → URL Configuration, set the **Site URL** to your production domain and add
   `https://<domain>/auth/callback` under **Redirect URLs**. Without this, confirmation emails send people to
   `http://localhost:3000`. Follow [docs/google-auth-setup.md](docs/google-auth-setup.md) for the full setup, including
   Google sign-in.
6. Turn off **Vercel Authentication** for Production under Settings → Deployment Protection, otherwise visitors (and
   email links) hit a Vercel login page.

## Design system

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#09090b` | Page base |
| `graphite` | `#121214` | Section bands, cards on dark |
| `ivory` | `#f5f1e8` | Primary type |
| `champagne` | `#c8ab74` | Accent, price, focus rings |

Motion language is adapted from the reference film: one smoothed scroll-progress value drives the narrative sequence,
type reveals are masked and staggered per word, media enters through a soft `clip-path` reveal, and pointer parallax is
capped at ±4°. Native scrolling is preserved and every animation collapses under `prefers-reduced-motion`.

## Known boundaries

- No online card payments by design.
- WhatsApp alerts use operator-initiated `wa.me` links; automated outbound delivery needs WhatsApp Business Platform
  credentials (`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`).
- Analytics rollups (`daily_metric_rollups`) are computed on read for the dashboard; schedule a materialisation job if
  event volume grows beyond a few hundred thousand rows.
- Trade-in base values live in `src/lib/data/catalog.ts` and can be moved into `trade_in_valuation_rules` once pricing is
  finalised with the dealership.
