# Stripe payments

Buyers outside Africa pay on Stripe's own payment page. Everyone in Africa keeps the
WhatsApp, mobile money and bank options.

## Go live, in order

Everything stays off for buyers until step 7.

1. **Admin → Database:** apply `0013_stripe_payments` and `0014_real_reviews_only`.
2. **Vercel → web1 → Environment Variables:** add `STRIPE_TEST_SECRET_KEY`
   (`sk_test_…`, from Stripe → Developers → API keys with test mode on). Keep
   `STRIPE_SECRET_KEY` for the live key (`sk_live_…`). Redeploy.
3. **Admin → Payments → 1. Test:** press **Set up**, then **Sync catalog**.
4. Turn **test mode** on. Open any phone on the site, press **Buy now** and pay with
   `4242 4242 4242 4242`, any future date, any CVC, and an address outside Africa.
5. Check that the order shows **Paid**, then refund it under **Payments and refunds**.
6. **2. Live:** press **Set up**, then **Sync catalog**.
7. **3. Accept real payments:** the button works once every check above it is done.
   Pay one small real order yourself, from outside Africa, and refund it.

**Stop real payments** closes online payment at once. Payments already started still finish.

## Who can pay online

The visitor's IP country and continent (from Vercel, not editable by the visitor) must be
outside Africa. An unknown location counts as Africa. A device set to an African time zone
is refused too, which catches most VPNs. Stripe does not accept a delivery address in Africa.
A payment with a card issued in Africa is accepted but flagged for you to check.

The country picker changes prices only. It never unlocks online payment.

## Where buyers pay

Every product page has a **Buy now** button for visitors outside Africa, and the bag has the same
choice at checkout. It shows only for full payment. If the visitor picked an African country in the
country picker, a line offers to switch to delivery outside Africa.

When the button is hidden for a signed-in admin, a note only admins see says why and offers test mode.

## Payment methods

**Set up** switches on every method the Stripe account may have. Stripe then shows each
buyer the ones that fit their country, currency and amount. Methods listed as "waiting"
need a step in Stripe → Settings → Payment methods; "not available" ones are refused by Stripe.

Prices are in US dollars. Stripe can show the buyer's own currency and adds its conversion
fee to that amount.

## Products

Each configuration (model, storage, colour, condition) is one Stripe product with its price,
picture and SKU. The site stays the source of truth: after changing prices, press
**Sync catalog** again. Only changes are sent. Checkout always charges the site's current price,
so an old catalog in Stripe never charges a buyer the wrong amount.

## Order states

| Stripe | Order |
| --- | --- |
| Paid in full | Paid |
| Bank debit still clearing | Awaiting payment. Do not ship. |
| Wrong amount, cancelled order, or paid twice | Unchanged. Marked "review" in Admin → Payments. |
| Refunded in full | Cancelled |

The server always asks Stripe for the result. The webhook
(`/api/payments/stripe/webhook`), the buyer's return and the daily job all run the same check.

## Refunds

Buyers can ask within 3 days of delivery (`/refunds`). The days count from when the order is
marked **Delivered**, so mark it the same day. Only the owner can refund, from
Admin → Payments. A refund made in the Stripe dashboard updates the order too.
