# Domain, branded email & WhatsApp updates — step by step

All of this is set up in dashboards. No code changes are needed.

---

## 1. Connect `mahanditech.co.ke` to the Vercel project

### 1.1 Add the domain in Vercel

1. Vercel → project **web1** → **Settings → Domains** → **Add Domain**.
2. Type `mahanditech.co.ke` → **Add**. When Vercel asks, choose
   **"Add www.mahanditech.co.ke and redirect mahanditech.co.ke to it"**. Or pick the reverse:
   the apex as primary and `www` redirecting. Either way works. The rest of this guide assumes the
   apex `mahanditech.co.ke` is the primary domain.
3. Vercel now shows **Invalid Configuration** and the exact DNS records it wants. Keep this tab open.

### 1.2 Point DNS at Vercel (at hosting.com, where you bought the domain)

hosting.com → **Domains → mahanditech.co.ke → DNS / Manage DNS records**:

| Type | Host / Name | Value | TTL |
| --- | --- | --- | --- |
| `A` | `@` | the IP Vercel shows (usually `76.76.21.21`) | 3600 or Auto |
| `CNAME` | `www` | the value Vercel shows (usually `cname.vercel-dns.com`) | 3600 or Auto |

- Delete any other `A` record on `@` and any parking-page or "website builder" records. A leftover
  record is the most common reason the domain flips between two sites.
- Leave `MX` and `TXT` records alone. Those are for email.
- *Alternative:* switch the nameservers to `ns1.vercel-dns.com` / `ns2.vercel-dns.com`. Vercel then
  manages all DNS, but any email records must be recreated in Vercel.

`.co.ke` changes usually propagate in 15 minutes to a few hours. Vercel's Domains page turns green
and issues the HTTPS certificate on its own.

### 1.3 Tell the app and Supabase about the new address

1. Vercel → **Settings → Environment Variables** → set `NEXT_PUBLIC_SITE_URL` =
   `https://mahanditech.co.ke` (Production) → **Redeploy**.
2. Supabase → **Authentication → URL Configuration**:
   - **Site URL**: `https://mahanditech.co.ke`. This is the fix for email links opening
     `localhost:3000`.
   - **Redirect URLs**: keep the existing ones and add
     `https://mahanditech.co.ke/auth/callback` and `https://www.mahanditech.co.ke/auth/callback`.
3. Google Cloud → **Credentials → your OAuth client** → **Authorized JavaScript origins**: add
   `https://mahanditech.co.ke` and `https://www.mahanditech.co.ke`. Leave the redirect URI unchanged
   (it is the Supabase one). In **OAuth consent screen → Authorized domains**, add `mahanditech.co.ke`.

### 1.4 Check

- `https://mahanditech.co.ke` loads with a padlock.
- `https://www.mahanditech.co.ke` redirects to it.
- Register a test account. The email link opens `https://mahanditech.co.ke/auth/callback…` and
  signs you in.

---

## 2. Emails from MAHANDI, not Supabase

By default Supabase sends from `noreply@mail.app.supabase.io` with the sender name **Supabase
Auth**, and only a few messages per hour. To send from your own name and address you need two
things:

1. **Custom SMTP**, so the sender is yours.
2. **Branded templates**, so the content is yours.

### 2.1 Choose a sender

| Option | Sender address | Good for | Notes |
| --- | --- | --- | --- |
| **A. Gmail** (start today) | `Mahanditechsuppliers@gmail.com` | Up to about 500 emails/day | Needs 2-Step Verification and an App Password |
| **B. Resend** (best, after the domain is live) | `noreply@mahanditech.co.ke` | Professional, best inbox placement | Free for 3,000 emails/month; needs 3 DNS records |

**Option A: Gmail App Password**

1. Sign in to Google as `Mahanditechsuppliers@gmail.com` → **myaccount.google.com → Security**.
   Turn on **2-Step Verification**.
2. Search **App passwords** → create one named `Supabase`. Google shows a 16-character password
   once. Copy it into the Supabase form directly; do not keep it anywhere else.
3. Fill in the SMTP settings (§2.2) with: host `smtp.gmail.com`, port `465`, username
   `Mahanditechsuppliers@gmail.com`, password = the app password.

**Option B: Resend with your domain**

1. resend.com → sign up → **Domains → Add domain** → `mahanditech.co.ke`.
2. Resend shows `MX`, `TXT` (SPF) and `TXT` (DKIM) records. Add them at hosting.com
   (same DNS page as §1.2) → **Verify**.
3. **API Keys → Create** (sending access). Use it as the SMTP password below, with host
   `smtp.resend.com`, port `465`, username `resend`.

### 2.2 Turn on custom SMTP in Supabase

Supabase → **Authentication → Emails → SMTP Settings** → **Enable custom SMTP**:

| Field | Value |
| --- | --- |
| Sender email | `Mahanditechsuppliers@gmail.com` (A) or `noreply@mahanditech.co.ke` (B) |
| Sender name | `MAHANDI TECH SUPPLIERS` |
| Host / Port / Username / Password | from §2.1 |
| Minimum interval | 30 seconds (default is fine) |

**Save**. Then **Authentication → Rate Limits** → raise *emails per hour* (for example to 100).

### 2.3 Branded templates

Supabase → **Authentication → Emails → Templates**:

| Template | Subject | Body |
| --- | --- | --- |
| Confirm signup | `Confirm your MAHANDI TECH SUPPLIERS account` | contents of `supabase/templates/confirm-signup.html` |
| Reset password | `Reset your MAHANDI TECH SUPPLIERS password` | contents of `supabase/templates/reset-password.html` |

These templates also use the `token_hash` link, so confirmation works even when the email is
opened on a different phone or browser.

### 2.4 Check

Register with a fresh address. The email should arrive from **MAHANDI TECH SUPPLIERS**, show the
gold "Confirm my account" button, and open `https://mahanditech.co.ke`. If nothing arrives, check
Supabase → **Logs → Auth** for the SMTP error. The usual causes are a wrong app password or an
unverified Resend domain.

---

## 3. WhatsApp updates to customers

### How customers opt in

- At **/register** they can add a WhatsApp number (the country dial code is prefilled) and tick
  **"Send me updates on WhatsApp"**. The box is unticked by default, so consent is explicit.
- Signed-in customers can subscribe or unsubscribe at any time in **/account → WhatsApp updates**.

### How you send

1. **/admin/promotions**: create or edit an offer, then click **Announce**. Or go straight to
   **/admin/broadcasts**.
2. Pick the kind (offer, new device, back in stock, announcement) and type the facts.
3. Click **Write it with AI**. Groq drafts a short message using only your facts, so it never
   invents a price or date. Edit it if needed.
4. Click **Send**.
   - **Without the WhatsApp Cloud API**, which is the default, you get a list of one-tap links.
     Each one opens WhatsApp on your phone with the message ready, and you press send. This is free
     and works today.
   - **With the Cloud API** configured (below), messages go out automatically to every subscriber,
     and the delivered/failed counts are logged in History.

### Optional: fully automatic sending (WhatsApp Business Cloud API)

WhatsApp only allows a business to *start* a conversation with a **pre-approved template**. That
is WhatsApp policy and applies to every provider.

1. **business.facebook.com** → create or select your business → **WhatsApp Manager**. Add a
   phone number that is **not** already active in the WhatsApp app (or migrate your business
   number).
2. **Message templates → Create** → category **Marketing**, name `mahandi_update`, language
   English, body:

   ```
   Hello {{1}}, {{2}}
   ```

   Submit. Approval usually takes minutes to a day.
3. **developers.facebook.com** → your app → **WhatsApp → API Setup**: note the **Phone number ID**.
   Create a **System user** access token with `whatsapp_business_messaging` permission (Business
   Settings → System users).
4. Vercel → Environment Variables (Production):

   | Variable | Value |
   | --- | --- |
   | `WHATSAPP_ACCESS_TOKEN` | the system-user token |
   | `WHATSAPP_PHONE_NUMBER_ID` | the phone number ID |
   | `WHATSAPP_TEMPLATE_NAME` | `mahandi_update` |
   | `WHATSAPP_TEMPLATE_LANG` | `en` |

5. Redeploy. **/admin/broadcasts** now says "automatic sending (Cloud API)".

Meta charges per marketing conversation (a few US cents in Kenya) after the free tier. Every
message ends with "Reply STOP to unsubscribe". Honour those replies straight away: the customer can
unsubscribe in **/account**, or you can remove them in Supabase → SQL Editor:

```sql
update profiles set whatsapp_opt_in = false where phone = '+2547XXXXXXXX';
```
