# Stripe Checkout integration — remaining setup

This file is the single source of truth for what is left to do after the
Checkout Studio parameters were wired into this site's existing Stripe
Checkout Session.

Scenario A applied: this codebase already created Checkout Sessions, so only
the parameters of that one call were changed. No new files, routes,
dependencies or server plumbing were added (this TODO file excepted).

## Values to Replace

There are **no placeholder values to replace** in code. The `sample_only`
parameters (`mode`, `success_url`, `cancel_url`, `line_items`) already held
real, working values in this codebase, and they were kept exactly as they
were rather than replaced with Stripe's sample placeholders.

**Files containing these parameters:**

- [src/lib/repository/stripe.ts](src/lib/repository/stripe.ts)

| Field | Current Value | What to Set |
|-------|--------------|-------------|
| mode | `payment` | Already correct for one-time payments (physical phones). Only change to `subscription` if the shop ever sells recurring billing. |
| success_url | `` `${origin}/pay/${order.reference}?card=return` `` | Already your real post-payment page. Keep it; `{CHECKOUT_SESSION_ID}` templating is not needed because the return page verifies the payment with Stripe server-side. |
| cancel_url | `` `${origin}/pay/${order.reference}?card=cancelled` `` | Already your real cancel/return page. Keep it. |
| line_items[].price | `price_data` with `currency: "usd"` and the order's exact `unit_amount`, using the synced Stripe product ID when the catalog has been synced, otherwise inline `product_data` (name, description, image) | Already real values — no `price_...` placeholder exists. Keep pressing **Sync catalog** in Admin → Payments after price changes so the synced product IDs stay current. |

One thing to double-check on deployment: `success_url` and `cancel_url` are
built from the request origin / `NEXT_PUBLIC_SITE_URL`, so make sure that
value is your production domain (no trailing slash) in Vercel — see
[.env.example](.env.example).

## Configured Parameters

These parameters were configured in Checkout Studio and are now set in code
exactly as configured there. The installed SDK is `stripe@23.4.0`
(≥ 21.0.0), which is why `ui_mode` below uses the new `hosted_page` value
rather than the legacy `hosted`.

**Files containing these parameters:**

- [src/lib/repository/stripe.ts](src/lib/repository/stripe.ts) (in `sessionParams`, used by the existing `stripe.checkout.sessions.create` call in `startStripePayment`)

| Parameter | Value |
|-----------|-------|
| ui_mode | `hosted_page` |
| billing_address_collection | `required` |
| phone_number_collection | `{ enabled: true }` |
| automatic_tax | `{ enabled: false }` |
| allow_promotion_codes | `true` |
| submit_type | `auto` |
| name_collection | `{ individual: { enabled: true, optional: true } }` |
| saved_payment_method_options | `{ payment_method_save: "enabled" }` |
| integration_identifier | `hosted_web_0001` |
| origin_context | `web` |
| payment_method_collection | **Intentionally not sent.** Checkout Studio has `always`, but this parameter may only be used with `mode: "subscription"` (Stripe rejects it for one-time payments). This shop's mode stays `payment`, so nothing was added. Revisit only if subscriptions are ever introduced. |

Notes on combinations to be aware of:

- `allow_promotion_codes: true` is set and **no `discounts` parameter exists**
  in the session, so there is no conflict today. Stripe rejects a session
  that carries both `discounts` and `allow_promotion_codes` (even `false`) —
  if discounts are ever applied in code, pick one or the other.
- `automatic_tax: { enabled: false }` means Stripe Tax is off for these
  sessions, matching the prices/duty wording already shown to buyers. No tax
  calculation happens in Stripe; do not flip this on in the Dashboard
  expecting it to take effect here.
- Existing application parameters were kept untouched, including
  `adaptive_pricing`, `customer_email`, `client_reference_id`, `metadata`,
  `payment_intent_data`, `shipping_options` and `custom_text.submit.message`.

## Removed parameters

One existing parameter was removed because it is a Checkout Studio setting
and Checkout Studio now leaves it unset:

| Parameter | Previous value | Why it was removed |
|-----------|----------------|--------------------|
| `shipping_address_collection` | `{ allowed_countries: [...ABROAD_COUNTRIES] }` (every non-African country Stripe serves, from `src/lib/geo.ts`) | Shipping-address collection is controlled by Checkout Studio and is not among the configured Field Intents, so per the integration instructions it was removed from the session call. |

⚠️ **Consequence to decide on:** with this parameter gone, Stripe Checkout no
longer restricts (or necessarily collects) the delivery-address country on
the payment page, and a paid session may arrive without
`collected_information.shipping_details`. The settlement code already treats
that data as optional and keeps working without it, but the order will then
have no delivery address from Stripe. If you need delivery addresses/orders
restricted to outside Africa as before, turn shipping-address collection on
in Stripe's Checkout Studio for this configuration and tell us — the
parameter can be restored from the value in the table above. Until then,
check the customer's details in the Stripe Dashboard/email before shipping
any online-payment order.

## Setup and next steps

### Environment variables (already named correctly — nothing to rename)

This is a Next.js app, not Vite, and the Stripe secret keys are server-only,
so they must **not** carry a `VITE_` prefix. The names already used in code
and in [.env.example](.env.example) are the ones to set in
**Vercel → your project → Settings → Environment Variables**, then redeploy:

| Variable | What to set |
|----------|-------------|
| `STRIPE_SECRET_KEY` | Live secret key (`sk_live_…`) from https://dashboard.stripe.com/apikeys |
| `STRIPE_TEST_SECRET_KEY` | Test secret key (`sk_test_…`) so Admin test mode keeps working once the live key is in |
| `STRIPE_WEBHOOK_SECRET` / `STRIPE_TEST_WEBHOOK_SECRET` | Optional. Only needed for a webhook endpoint you create by hand. The normal path (**Admin → Payments → Set up**) creates the webhook endpoint for `/api/payments/stripe/webhook` and stores its secret in the database automatically. |

No publishable key is needed: buyers are redirected to Stripe's hosted page
and the browser never loads Stripe.js.

### Project structure of the integration (unchanged apart from the session parameters)

- `src/lib/repository/stripe.ts` — `startStripePayment` creates the session
  (`stripe.checkout.sessions.create`); `sessionParams` builds its parameters
  (the only function changed for this task).
- `src/lib/stripe/client.ts` / `src/lib/stripe/core.ts` — existing Stripe
  client (test/live key selection) and pure pricing/status helpers. Untouched;
  note the client pins an explicit Stripe API version already, so no version
  was guessed or changed here.
- `src/app/api/payments/stripe/route.ts` — existing endpoint the site calls
  to open a payment page. Untouched.
- `src/app/api/payments/stripe/webhook/route.ts` — existing webhook that
  settles payments. Untouched.
- `src/lib/repository/stripe-admin.ts` — existing Admin → Payments setup
  (webhook creation, payment-method enabling, catalog sync). Untouched.
- `docs/stripe.md` — the shop's existing go-live runbook; follow it alongside
  this file.

### How the integration works (flow overview)

1. A buyer outside Africa chooses **Buy now** / card payment on the site.
2. The site calls `POST /api/payments/stripe`, which (server-side, after its
   existing checks) calls `startStripePayment`.
3. `sessionParams` builds the Checkout Session with the Checkout Studio
   parameters above plus this shop's own order data (line items priced to the
   cent, shipping option, order metadata, success/cancel URLs), and Stripe
   returns a hosted-page URL the buyer is redirected to.
4. Stripe processes payment on its own page (billing address and phone now
   collected there, promotion codes accepted, saved cards offered).
5. On return to `/pay/<reference>?card=return`, and independently via the
   webhook, the server asks Stripe for the true result and only then marks
   the order paid — the browser/webhook body is never trusted on its own.
   Existing behaviour (test vs. live money separation, reuse of an open
   session, refunds) is unchanged.

### Testing

1. Deploy, then in **Admin → Payments** run **Set up** and **Sync catalog**
   for test mode (existing steps in [docs/stripe.md](docs/stripe.md)).
2. Turn test mode on, place a test order and pay with Stripe's test card
   `4242 4242 4242 4242`, any future expiry date and any CVC. A declined test
   card is `4000 0000 0000 0002`.
3. Confirm the order shows **Paid**, the billing address/phone appear in
   Stripe's Checkout Session, and a promotion code (if you create one in
   test mode) can be entered on the hosted page.
4. Refund the test payment from Admin → Payments, then repeat the setup for
   live keys before pressing **Accept real payments**.

### Next steps

- Products/prices: keep them in sync via **Admin → Payments → Sync catalog**
  after any price change; Checkout charges the site's current price, not a
  stale Dashboard price (see [docs/stripe.md](docs/stripe.md)).
- Decide the shipping-address question in “Removed parameters” above before
  relying on online-payment orders for fulfilment.
- Fulfilment/order tracking are the existing order flows; nothing new was
  added by this change.
- If Stripe Checkout Studio settings are changed later in the Dashboard,
  update the configured-parameters table in this file and the matching
  values in `sessionParams` together — Studio is the source of truth for
  those fields, this code is just where they are sent.

## Stripe Dashboard settings — recommended values for this site

These are **Dashboard-only account settings** (Stripe applies them to the
hosted Checkout page automatically). None of them needs a code change and
none belongs in `sessionParams`. Values below are matched to this site's
actual published policies (`/refunds`, `/terms`, `/privacy`, company details
in `src/lib/constants.ts`), so copy them as-is. Three things in the current
screenshots are wrong for this site and are called out: the **7 days**
period (your policy is 3 days), the `example.com` refund URL, and the
legal/contact toggles being off.

### Store policies — refund and return policy

| Setting | Recommended value | Why (matches your site) |
|---------|-------------------|-------------------------|
| Display your refund and return policy | **ON** (already on) | Your `/refunds` page is published and linked from the site; showing it boosts trust/conversion. |
| Returns are accepted | **Ticked** | `/refunds` — “What to send back”: customers return the device. |
| Exchanges are accepted | **Unticked** | Your published policy promises a *refund* to the original payment method, not an exchange. Faults after the window are handled under warranty. Don't let Stripe highlight an exchange promise the site doesn't make. |
| Refunds are offered | **Ticked** | `/refunds` — full order price refunded once the returned device is checked. |
| Refunds, returns or exchange period | **3 days / of delivery / for free** — ⚠️ change from the `7 days` currently selected | `REFUND_WINDOW_DAYS = 3` drives `/refunds`, `/terms` (“within 3 days after you receive your order”) and the checkout message. A 7‑day Stripe highlight would over-promise what the site enforces. “For free” here = the order price is refunded in full; the customer still pays the return courier (next row). |
| Exceptions apply on certain items | **Ticked** | `/refunds` excludes locked devices (“we cannot accept a locked device”) and requires everything in the box in the condition received — sign out of iCloud/Google/Samsung first. |
| Return logistics | **Customer is responsible for return shipping** (already selected) | `/refunds` — “Who pays for the return”: the customer pays the courier; you refund the order price, not the return cost. |
| In-store returns are available | **Unticked** | Online Stripe payment is only offered to buyers *outside Africa* (enforced in code), so Mombasa in‑store returns are not available to this checkout audience. Shop pickup exists on the site for local buyers, but advertising in‑store returns in Stripe would mislead international buyers. |
| Refund and return policy URL (Required) | `https://mahanditech.co.ke/refunds` — ⚠️ replace `https://example.com/return-policy` | Your real, published refund policy page. |
| Custom message (optional, 300 chars) | Paste exactly: `Ask for a refund within 3 days of delivery. Send the device back unlocked, with everything in the box — you pay the return courier and we refund the order price to your original payment method. We pay import duty, so nothing is due on delivery.` (244 characters) | Matches `/refunds` wording (3 days, unlocked, complete box, customer pays return courier, refund to original payment method) plus the duty-paid promise already shown at checkout. |

### Legal policies and contact information (toggles currently OFF in your screenshot)

Turn both **ON**, after filling **Public details** (the “Public details”
links in Stripe lead to the same settings page):

| Setting | Recommended value |
|---------|-------------------|
| Display links to your terms of service and privacy policies | **ON** — Terms: `https://mahanditech.co.ke/terms` · Privacy: `https://mahanditech.co.ke/privacy` (set these URLs in Public details). Both pages are live on the site. |
| Display support contact information | **ON** — Support email: `Mahanditechsuppliers@gmail.com` · Support phone/WhatsApp: `+254 142 508 046` (enter `+254142508046` if Stripe wants international format; hours Mon–Sat 08:00–19:00 EAT if a hours field exists). These are the contact details published site-wide in `src/lib/constants.ts` and on `/terms` + `/privacy`. |

### Public details (linked as Public information / Public details)

| Field | Value |
|-------|-------|
| Business/product name | `MAHANDI TECH SUPPLIERS` |
| Website URL | `https://mahanditech.co.ke` |
| Statement descriptor | `MAHANDI TECH SUPPLIERS` (exactly 22 characters, Stripe's maximum — what buyers see on their card statement). Shorter fallback if your bank truncates: `MAHANDI TECH`. |
| Support email | `Mahanditechsuppliers@gmail.com` |
| Support phone | `+254142508046` |
| Business address | Mombasa, Kenya — enter the exact registered address from your Stripe account/KYC here; the repo only publishes “Mombasa, Kenya”, so don't invent a street address in Dashboard fields. |

### Checkout page settings (remaining screenshot items)

| Setting | Recommended value | Why |
|---------|-------------------|-----|
| Address autocomplete (Google Maps) | **ON** (already on, keep) | Billing-address collection is now `required` in the session, so autocomplete reduces address typos. Manual entry remains available. No code needed — Stripe handles it on the hosted page. |
| Adaptive Pricing | **Enable** in the Adaptive Pricing settings Stripe links to | Matches `adaptive_pricing: { enabled: true }` already sent per-session in `sessionParams`. Buyers abroad see their own currency including Stripe's conversion fee; you settle in USD (see [docs/stripe.md](docs/stripe.md)). |
| Appearance (Branding settings) | Upload the site icon `public/icons/icon-512.png` (also in the repo as `src/app/icon.svg`); brand/accent colour champagne gold `#C8AB74` (your Tailwind palette); leave the light background/default theme | Recognisable gold-on-dark branding carried into Checkout; a light page background stays readable and trustworthy for buyers. |
| Domain (Custom domains) | **Leave the default `checkout.stripe.com` URL for launch**; optionally add `pay.mahanditech.co.ke` later via Custom domains using the exact CNAME Stripe shows | Zero DNS risk to start; the site already redirects to whatever URL Stripe returns (`session.url`), so a custom domain needs no code change whenever you add one. |
| Pricing display (Monthly vs Annual terms) | **Leave “Monthly terms” selected** | Irrelevant here: no annual/monthly subscription pricing exists and sessions are one-time `payment` mode. Don't switch to Annual — it only affects how subscription prices are labelled. |
| Tax display — “Show total before exclusive taxes” | **OFF** (already off, keep) | `automatic_tax` is disabled in the session and prices are duty‑paid (“the price you see is the price you pay”), so there are no exclusive taxes to show a pre-tax total for. |
| Subscriptions — Limit customers to 1 subscription | **OFF** (already off, keep) | No subscriptions are sold; this only matters if subscriptions are ever launched. |
| Default dashboard billing mode | **Leave “Flexible”** | Per Stripe's own description this only governs Payment Links/pricing-table subscription behaviour, which this site doesn't use. |
| Promotional emails API — “Accept terms of service” | **Don't accept yet — defer** | This lets Stripe send promotional/recovery emails. Your privacy policy currently covers order processing, not promotional email, and the site already follows up buyers itself (WhatsApp/order reference) under a “we do not sell data or use advertising trackers” stance. Revisit only after updating `/privacy` to cover promotional email and deciding the consent wording. |
| Configure webhooks (Next steps in screenshot) | **Don't configure by hand in the Dashboard** | Already automated: Admin → Payments → **Set up** creates the endpoint for `/api/payments/stripe/webhook` with this integration's events and stores the secret. See [docs/stripe.md](docs/stripe.md). |

Apply in this order and press **Save**: ① fix `7 days` → `3 days`,
② replace the `example.com` refund URL, ③ fill Public details,
④ turn Legal policies + Contact Information ON, ⑤ set the Return
logistics / custom message values above.

### Resources

- Stripe support: https://support.stripe.com
- Stripe docs / MCP: https://docs.stripe.com/mcp
- Existing runbook: [docs/stripe.md](docs/stripe.md)
