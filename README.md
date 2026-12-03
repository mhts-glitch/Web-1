# MAHANDI TECH SUPPLIERS

Luxury, mobile-first commerce for iPhone and Samsung Galaxy devices, built for a Mombasa dealership serving Kenya,
Uganda, Rwanda, Tanzania, Zambia, Zimbabwe, Malawi, and worldwide USD delivery.

**Assisted checkout only.** No card processing happens on this site. Every order creates a uniquely referenced intent
(`MTS-ORD-...`) and then hands the customer to a verified WhatsApp thread, phone call or pre-addressed email.

**Delivery.** Same-day across Mombasa for confirmed orders before 15:00 EAT; 24–48h nationwide; DHL Express or FedEx
Courier Services for every regional and international order. Delivery is currently free on all orders, and each device
ships with a tempered glass screen protector and a protective back cover at no charge. These facts live in one place —
`LOGISTICS` in `src/lib/constants.ts` — and are rendered from there everywhere delivery or offers are mentioned, so
prices, checkout, the courier table, product pages and the WhatsApp summaries cannot drift apart.

**Operator guides:** [admin access & the AI concierge](docs/admin-and-chatbot.md).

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
npm run test        # vitest unit suite (41 tests)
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

Manual selector (cookie) → Vercel `x-vercel-ip-country` → default Kenya → rest-of-world USD.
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
supabase db push          # apply migrations 0001 → 0006
```

- `0001_init.sql` — types, tables, indexes, triggers, RLS policies, seed profiles hook.
- `0002_seed_reference.sql` — currencies, countries, payment methods, store settings.
- `0003_catalog_seed.sql` — products and verified media.
- `0004_variants.sql` — every variant, generated by `npm run db:seed`.
- `0005_reviews_seed.sql` — 100 verified reviews across eight markets, generated by `npm run db:reviews`. Idempotent:
  keyed on `(customer_name, title)` through a partial unique index, so re-running never duplicates the wall.
- `0006_review_workflow.sql` — reviewer email/status columns and the moderation indexes.

Run `npm run verify:db` before deploying. It applies every migration to a real Postgres (PGlite) in-process and
asserts seed counts, country→currency→payment integrity, SKU uniqueness, review distribution across markets, both
triggers, RLS policy count, and constraint enforcement. This is what caught a duplicate-SKU bug in the generated variant seed.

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

Required in production beyond Supabase: `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET`, and one AI key — `GROQ_API_KEY`
(recommended, free plan), `OPENAI_API_KEY` or `ANTHROPIC_API_KEY`. Optional: `EXCHANGE_RATE_API_URL`, `UPSTASH_REDIS_REST_*` or `KV_REST_API_*`, WhatsApp Business
Platform credentials.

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

The wall is 100 seeded verified reviews distributed across the eight markets (Kenya 28, Uganda 16, Tanzania 14,
Rwanda 11, Zambia 10, Zimbabwe 10, Malawi 7, international 4) and shown in a filterable slideshow on `/reviews`,
`/trust` and the home page — autoplay pauses on hover, respects `prefers-reduced-motion`, and has manual controls.

New submissions go to `/admin/reviews` as `pending`. Publishing verifies them, makes them live immediately, and opens a
pre-written WhatsApp message announcing it to the reviewer. Reviewers can check progress at `/reviews` with their order
reference plus the email they submitted.

## Deployment

1. Push this branch to GitHub.
2. Import the repository in Vercel (framework preset: Next.js).
3. Add the environment variables above for Production, Preview, and Development.
4. Deploy. Vercel registers the two cron jobs from `vercel.json`.
5. In Supabase → Authentication → URL configuration, add your production domain and
   `https://<domain>/auth/callback` as a redirect URL, and enable the Google provider if required.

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
