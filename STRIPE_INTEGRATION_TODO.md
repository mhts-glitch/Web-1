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

### Resources

- Stripe support: https://support.stripe.com
- Stripe docs / MCP: https://docs.stripe.com/mcp
- Existing runbook: [docs/stripe.md](docs/stripe.md)
