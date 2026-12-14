# USDC checkout (US and Europe)

Buyers whose IP is in the United States, the EU/EEA, the UK or Switzerland, on USD
pricing, see **"USDC (card, Apple Pay or crypto wallet)"** at checkout, for outright
purchases. Everyone else keeps the existing payment options.

## How a payment works

1. The order is created as usual; the server opens a USDC payment for it and gives
   the buyer's browser a secret (only its hash is stored).
2. The buyer presses **Pay**, signs in with Privy (email, Google or their own wallet).
   Privy creates a wallet for them if they have none.
3. If the wallet holds too little USDC, Privy's top-up opens (card / Apple Pay via Stripe
   in the US and EU).
4. The browser registers the paying wallet, then sends one USDC transfer on Base to
   `USDC_RECEIVING_ADDRESS`.
5. `/api/payments/usdc` checks the transaction on Base and marks the order **paid** only
   if: it is genuine USDC on Base, sent to our wallet, from the registered wallet, after
   it was registered, for at least the order total, and 3 blocks deep. A transaction can
   pay only one order. The tracking note and Admin → Orders link to the receipt on Basescan.

Buyers can finish later at `/pay/<reference>` on the same browser.

## Setup

1. **Vercel → Environment Variables:** `USDC_RECEIVING_ADDRESS` = your USDC address on
   **Base**. Redeploy.
2. **Admin → Migrations:** run `0012_usdc_payments`.
3. **Privy dashboard** (app `cmxmk8i5a00420il5lyye27cg`):
   - Allowed domains: `mahanditech.co.ke` and `www.mahanditech.co.ke`.
   - Login methods: Email, Google, External wallets.
   - Embedded wallets: Ethereum, create for users without wallets.
   - Funding / Add funds: enable card (Stripe) onramp for **USDC on Base**.
   - Gas sponsorship: enable for **Base**, so buyers need no ETH for fees.
   - Apple Pay: ask Privy support to whitelist the domain.
4. Test with a small order before announcing it.

## Refunds

Send USDC back from your wallet to the address that paid (shown on Basescan via the
order's transaction link), after your team approves it.
