# Go-live checklist

What was verified on the live site (3 December 2026) and what is left. Do the steps in order.

| # | Item | Status |
|---|---|---|
| 1 | Production deployment (`web1-mhts1.vercel.app`) | ✅ Live, all features deployed |
| 2 | Admin allow-list `ADMIN_EMAILS` | ✅ Set to `mahanditechsuppliers@gmail.com` |
| 3 | Domains added to Vercel (`www` → apex redirect) | ✅ Done |
| 4 | Your account has the **admin** role | ⏳ You: step A |
| 5 | Database updates **0008** and **0009** | ❌ Not applied: step B |
| 6 | `mahanditech.co.ke` registered and resolving | ❌ Registry says the domain does not exist (NXDOMAIN): step C |
| 7 | Site URL + Supabase redirect URLs on the new domain | ⏳ After step C: step D |
| 8 | Google sign-in | ❌ Not enabled in Supabase: step E |
| 9 | AI chatbot (Groq key) | ❌ `GROQ_API_KEY` not set: step F |
| 10 | WhatsApp automatic sending | Optional: step G |
| 11 | Test orders shown in "just bought" pop-ups | Optional: step H |

## A. Make your account an administrator

1. Open the live site → **Sign in** → **Create account** with `Mahanditechsuppliers@gmail.com`. Confirm the email.
2. Supabase dashboard → your project → **SQL Editor** → **New query**, paste and **Run**:
   ```sql
   update profiles set role = 'admin'
   where id = (select id from auth.users where lower(email) = 'mahanditechsuppliers@gmail.com');
   ```
   It should say `1 row affected`. `0 rows` means the account does not exist yet: do step 1 first.
3. On the site, **sign out and sign in again**. Account menu → **Admin console**.

## B. Apply database updates 0008 and 0009

Easiest: **Admin console → Database**, click **Apply** next to `0008_promotions_admin.sql`, wait for it to finish, then
**Apply** next to `0009_spin_wheel.sql`.

If the button reports an error, run them by hand in Supabase **SQL Editor**:
open `supabase/migrations/0008_promotions_admin.sql` on GitHub, copy all, paste, **Run**; then the same for
`0009_spin_wheel.sql`. Both are safe to run twice.

When done, the December sale banner, countdown, bulk discounts, WhatsApp opt-in, spin wheel and the admin
**Background & effects** settings all switch on (refresh after a minute).

## C. Activate the domain at Hosting.com

The `.ke` registry currently returns "no such domain", so no DNS record can work yet.

1. Log in to Hosting.com → **Domains** → `mahanditech.co.ke`.
2. Check the status is **Active**. If it is *Pending*, *Pending registration*, *Awaiting documents* or
   *Unpaid*, finish that first (pay the invoice, or upload what KENIC asks for), or open a support ticket asking
   them to complete the `.co.ke` registration.
3. **Nameservers**: choose Hosting.com's default nameservers (so their DNS editor is used).
4. **DNS / Zone editor** for `mahanditech.co.ke`:

   | Type | Name | Value | TTL |
   |---|---|---|---|
   | A | `@` | `76.76.21.21` | 3600 |
   | CNAME | `www` | `cname.vercel-dns.com` | 3600 |

   Delete any other **A**, **AAAA** or **CNAME** on `@` and `www` (for example a parking IP). Leave MX/TXT (email)
   records alone.
5. Wait 1–24 h. Check with <https://dnschecker.org/#A/mahanditech.co.ke>. It should show `76.76.21.21`. Vercel
   then issues the HTTPS certificate on its own.

## D. Switch the site to the new domain (after C works)

1. Vercel → project **web1** → **Settings → Environment Variables** → `NEXT_PUBLIC_SITE_URL` → edit to
   `https://mahanditech.co.ke` → Save.
2. Supabase → **Authentication → URL Configuration**:
   - **Site URL**: `https://mahanditech.co.ke`
   - **Redirect URLs**: add `https://mahanditech.co.ke/**` (keep the `vercel.app` ones too).
3. Vercel → **Deployments** → latest production → **⋯ → Redeploy**.

## E. Turn on Google sign-in

Follow [google-auth-setup.md](google-auth-setup.md). In short:

1. Google Cloud Console → **APIs & Services → Credentials → Create OAuth client ID** (Web application).
   Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
2. Supabase → **Authentication → Providers → Google** → enable, paste Client ID and Client secret → Save.

The Google button appears on the sign-in page automatically once the provider is on.

## F. Turn on the AI chatbot

1. <https://console.groq.com/keys> → **Create API key** → copy it (starts with `gsk_`).
2. Vercel → **Settings → Environment Variables** → **Add**: name `GROQ_API_KEY`, value = the key, environments
   Production + Preview, type **Sensitive** → Save.
3. Redeploy (as in D.3). Never paste the key into chat, email or code.

## G. (Optional) Automatic WhatsApp broadcasts

Without these, broadcasts open ready-made WhatsApp messages you send yourself. To send automatically you need a
WhatsApp Business (Meta Cloud API) account with an approved message template, then add on Vercel:
`WHATSAPP_ACCESS_TOKEN` (Sensitive), `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`,
`WHATSAPP_TEMPLATE_LANG` (e.g. `en`). Redeploy.

## H. (Optional) Remove test orders from the pop-ups

The "someone just bought" pop-ups show real orders from the last 72 hours. If the orders placed on 3 December
around 19:40 were tests, open each in **Admin console → Orders** and set its status to **Cancelled**: cancelled orders never appear.
