# Online payments (US and Europe)

Buyers whose IP is in the United States, the EU/EEA, the UK or Switzerland, on USD
pricing, buying outright, see two extra options at checkout. Everyone else keeps the
existing options.

- **Card (Visa, Mastercard, Amex, Apple Pay)**: Paystack's secure checkout. The bank sees
  a normal purchase from MAHANDI TECH SUPPLIERS. This is offered first because it is
  declined least.
- **USDC (card, Apple Pay or crypto wallet)**: Privy. The buyer tops up a wallet with
  Apple Pay / Google Pay, a card or a bank transfer, then pays in USDC on Base.

After reserving, the buyer can switch between the two at any time, so a declined card
never ends the sale.

## Avoiding declines (what the checkout does)

1. Card checkout through Paystack, with Apple Pay.
2. USDC top-up by bank transfer as well as card (1–3 business days; the order stays reserved).
3. Apple Pay offered first on Apple devices, Google Pay on others.
4. If a top-up fails, the next attempt goes to another provider: Stripe → Coinbase → MoonPay.
5. A recovery panel after any failure: try another provider or method, pay by card
   instead, or message us on WhatsApp.
6. Tips before paying: debit cards and Apple Pay are approved most, expect a bank
   approval step, use your own card from your own country, and the exact total and fees.
7. The buyer's email is filled in for sign-in and the card receipt.
8. A partly funded wallet shows what is still needed, so a large order can be split
   across methods (the buyer's own money, collected in their own wallet, sent as one payment).
9. Every failed or cancelled step is recorded in **Admin → Payments** and alerts the team
   (Inbox, and WhatsApp when `PAYMENT_ALERT_PHONE` and the WhatsApp Cloud API are set).

## How a USDC payment is checked

`/api/payments/usdc` marks the order **paid** only if the transaction is genuine USDC on
the payment's network, sent to our wallet, from the wallet registered just before
sending, after it was registered, for at least the order total, and 3 blocks deep.
A transaction can pay only one order.

## How a card payment is checked

Paystack sends the buyer back to `/pay/<reference>?card=return` and calls
`/api/payments/card/webhook` (signature checked). Either way the server asks Paystack
for the result itself and marks the order paid only for the full amount in the
expected currency.

## Setup

1. **Admin → Database:** run `0012_online_payments`.
2. **Paystack** (paystack.com, Kenyan business account):
   - Settings → API Keys: copy the **live** secret key (`sk_live_…`) and the **test**
     secret key (`sk_test_…`).
   - Settings → API Keys & Webhooks → Webhook URL (live and test):
     `https://mahanditech.co.ke/api/payments/card/webhook`
   - Ask Paystack to enable **USD** and **international cards** (and Apple Pay). Until USD is
     on, set `PAYSTACK_CURRENCY=KES` to charge in shillings.
3. **Vercel → Environment Variables:** `PAYSTACK_SECRET_KEY`, `PAYSTACK_TEST_SECRET_KEY`,
   `PAYSTACK_CURRENCY`, `USDC_RECEIVING_ADDRESS` (your USDC address on **Base**),
   optional `USDC_TEST_RECEIVING_ADDRESS`, `PAYMENT_ALERT_PHONE`. Redeploy.
4. **Privy dashboard** (app `cmxmk8i5a00420il5lyye27cg`):
   - Allowed domains: `mahanditech.co.ke` and `www.mahanditech.co.ke`.
   - Login methods: Email, Google, External wallets.
   - Embedded wallets: Ethereum, create for users without wallets.
   - Funding / Add funds: enable the fiat onramp (card, Apple Pay, Google Pay, bank) for
     **USDC on Base**, with Stripe, Coinbase and MoonPay as providers, and sandbox for testing.
   - Gas sponsorship: enable for **Base** and **Base Sepolia**.
   - Apple Pay: ask Privy support to whitelist the domain.
5. Check **Admin → Payments → Setup** shows everything ready.

## Testing from anywhere (Kenya included)

Admin → Payments → **Turn test mode on**. Only your browser is affected, for 12 hours.
The card and USDC options then appear for you wherever you are, using test money only;
your orders are marked `[TEST ORDER - do not ship]`.

- Card: Paystack test card `4084 0840 8408 4081`, any future expiry, CVV `408`,
  PIN `0000`, OTP `123456`. Paystack's docs list cards that decline, to see the recovery screen.
- USDC: runs on Base Sepolia. Sign in, copy your wallet address, get free test USDC at
  faucet.circle.com (Base Sepolia), then press Pay again. The top-up window opens in sandbox mode.

Then confirm the order shows **Paid** in Admin → Orders, an alert appears in the Inbox,
and the attempts appear in Admin → Payments. Turn test mode off when done.

## Refunds

Card: refund from the Paystack dashboard. USDC: send USDC back to the address that paid
(shown via the order's transaction link), after your team approves it.
