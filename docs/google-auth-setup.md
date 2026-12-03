# Email confirmation, Google sign-in & sign-up — step by step

Everything on this page is dashboard configuration. No code changes are needed: the site already
has the callback route, the Google button, and the email + password forms.

There are three parts, and **Part 1 is required** — it is what fixes the error people see after
creating an account.

| Part | What it fixes |
| --- | --- |
| 1 | The confirmation email opens `localhost:3000` (or a Vercel login wall) instead of the site |
| 2 | The confirmation email fails when it is opened on a different phone or browser |
| 3 | "Continue with Google" on `/login` and `/register` |

Throughout, `<project-ref>` is the first part of your Supabase URL
(`https://<project-ref>.supabase.co`). Find it in Supabase → **Project Settings → General**, or in
Vercel → **Settings → Environment Variables** as `SUPABASE_PROJECT_REF`.

The live domain used below is `https://web1-mhts1.vercel.app`. When `mahanditech.co.ke` is attached to
the project, add it everywhere the Vercel domain appears.

---

## Part 1 — Fix the email redirect (required)

### Why the link goes to the wrong place

The confirmation link in the email is built by **Supabase**, not by this site. Supabase only sends
the visitor back to a URL that is on its allow-list (**Redirect URLs**). If the requested URL is not
on the list, it does not raise an error — it silently falls back to the project's **Site URL**, which
is still `http://localhost:3000` on a new project. The phone then tries to open `localhost:3000`,
which is the phone itself, and shows `ERR_CONNECTION_REFUSED`. The account was created correctly;
only the return trip is broken.

There is a second trap: Supabase matches the allow-list against the **whole URL, query string
included**. An entry of `https://<domain>/auth/callback` does **not** match
`https://<domain>/auth/callback?next=/account`. This site therefore sends Supabase a callback URL
with no query string at all and remembers the destination in a short-lived cookie, so the exact
entries below work as written.

### Step 1.1 — Set the Site URL

1. Open [supabase.com/dashboard](https://supabase.com/dashboard) and select the project.
2. In the left sidebar choose **Authentication → URL Configuration**.
3. Set **Site URL** to the live site, with no trailing slash:

   ```
   https://web1-mhts1.vercel.app
   ```

4. Click **Save changes**.

### Step 1.2 — Allow the callback URL

On the same page, under **Redirect URLs**, add each line below (use **Add URL** for each), then
**Save changes**:

```
https://web1-mhts1.vercel.app/auth/callback
https://web1-*-mhts1.vercel.app/auth/callback
http://localhost:3000/auth/callback
https://mahanditech.co.ke/auth/callback
https://www.mahanditech.co.ke/auth/callback
```

- Line 1 is the production callback. This is the one that matters.
- Line 2 is a wildcard so preview deployments (`web1-git-<branch>-mhts1.vercel.app`) work too.
- Line 3 is for local development with `npm run dev`.
- Lines 4–5 only matter once the custom domain is attached; adding them now is harmless.

Enter them exactly as shown — no `?next=`, no trailing slash. If you ever add a query string to an
entry, Supabase will only honour redirects that carry that same query string.

### Step 1.3 — Make sure the production site is public

If the site itself is behind Vercel Authentication, every email link lands on a Vercel login page:

1. Vercel → your project → **Settings → Deployment Protection**.
2. Set **Vercel Authentication** to **Disabled** for the **Production** environment (keep it on for
   Preview if you want).
3. Save. No redeploy is needed for this setting.

### Step 1.4 — Test

1. Open `https://web1-mhts1.vercel.app/register` and create an account with a new email address.
2. Open the email and click the confirmation link.
3. Expected: the browser returns to the site, the address bar ends in `/account`, and you are signed in.

If the link still opens `localhost:3000`, the Site URL was not saved, or you are clicking a link
from an **old** email — request a fresh one from `/forgot-password`.

---

## Part 2 — Make email links work on any device (recommended)

### Why

By default Supabase sends a PKCE link that can only be completed **in the same browser that started
the sign-up**. A customer who registers in Chrome and then opens the email in the Gmail app (or on
another phone) gets "This link was opened in a different browser or device". The site now shows that
message instead of a blank page, but the fix is to send a link that works everywhere.

### Step 2.1 — Confirm signup template

1. Supabase → **Authentication → Emails** (older dashboards: **Email Templates**).
2. Open **Confirm signup**.
3. Replace the button's link with:

   ```html
   <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup">
     Confirm your account
   </a>
   ```

4. **Save**.

### Step 2.2 — Reset password template

Open **Reset password** and use:

```html
<a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery">
  Reset your password
</a>
```

A recovery link always ends on the password form, whatever destination was stored. These links point
straight at the site, so the Redirect URLs list is not involved; `{{ .SiteURL }}` resolves to the
Site URL from Step 1.1.

### Step 2.3 — Other templates (only if you use them)

| Template | `type=` |
| --- | --- |
| Magic link | `magiclink` |
| Invite user | `invite` |
| Change email address | `email_change` |

Leave the subject lines and body copy as they are; only the link changes. `{{ .SiteURL }}` resolves
to the Site URL from Step 1.1, so the link is always the live domain.

### Step 2.4 — Test

Register on a phone, then open the email in a different browser or on a laptop. The link should
still sign you in.

---

## Part 3 — Google sign-in and sign-up

"Continue with Google" appears on both `/login` and `/register`. There is no separate Google
sign-up: the first time someone signs in with Google, Supabase creates the account, and later
sign-ins reuse it. If the person already has an email/password account with the same address,
Supabase links the Google identity to it.

### Step 3.1 — Create or pick a Google Cloud project

1. Open [console.cloud.google.com](https://console.cloud.google.com).
2. In the project picker (top bar) click **New project** (or select an existing one).
3. Name it something like `MAHANDI storefront` and click **Create**, then select it.

### Step 3.2 — Configure the consent screen

1. Left menu → **APIs & Services → OAuth consent screen** (in the newer console this is
   **Google Auth Platform → Branding**).
2. User type: **External** → **Create**.
3. Fill in:
   - **App name**: `MAHANDI TECH SUPPLIERS`
   - **User support email**: `Mahanditechsuppliers@gmail.com`
   - **App logo**: optional (a square PNG/JPG, at least 120×120 px)
   - **Application home page**: `https://web1-mhts1.vercel.app`
   - **Privacy policy link**: `https://web1-mhts1.vercel.app/privacy` (or the page you use)
   - **Terms of service link**: `https://web1-mhts1.vercel.app/terms`
   - **Authorized domains**: add `vercel.app` and `mahanditech.co.ke`
   - **Developer contact information**: `Mahanditechsuppliers@gmail.com`
4. **Save and continue**.
5. **Scopes**: the defaults (`openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`) are
   enough. **Save and continue**.
6. **Test users**: while the app is in *Testing*, only listed Google accounts can sign in. Add the
   accounts you will test with (e.g. `Mahanditechsuppliers@gmail.com`) → **Save and continue**.
7. When you are ready for real customers, go back to **OAuth consent screen → Publish app**. Until
   then, customers see "Google hasn't verified this app" and cannot continue.

### Step 3.3 — Create the OAuth client

1. Left menu → **APIs & Services → Credentials**.
2. **Create credentials → OAuth client ID**.
3. Application type: **Web application**. Name: `MAHANDI storefront`.
4. **Authorized JavaScript origins** — add each:

   ```
   https://web1-mhts1.vercel.app
   https://mahanditech.co.ke
   https://www.mahanditech.co.ke
   http://localhost:3000
   ```

5. **Authorized redirect URIs** — add exactly this one, replacing `<project-ref>`:

   ```
   https://<project-ref>.supabase.co/auth/v1/callback
   ```

   This is the Supabase callback, not your site. Your site's own `/auth/callback` must **not** be
   added here — Google only ever returns to Supabase, and Supabase returns to the site.
6. **Create**. A dialog shows the **Client ID** and **Client secret**. Keep the tab open or copy both
   somewhere safe.

### Step 3.4 — Give the client to Supabase

1. Supabase → **Authentication → Sign In / Providers** (older dashboards: **Providers**).
2. Find **Google** and switch it **Enabled**.
3. Paste the **Client ID** and **Client Secret** from Step 3.3.
4. Leave **Skip nonce checks** off.
5. **Save**.

The panel shows the callback URL to use in Google Cloud — confirm it matches the redirect URI you
entered in Step 3.3.5.

### Step 3.5 — Test

1. Open `https://web1-mhts1.vercel.app/login` (or `/register`) and click **Continue with Google**.
2. Choose an account. Expected: you return to the site signed in, at `/account`.
3. To make that account an admin, run the SQL in
   [admin-and-chatbot.md](admin-and-chatbot.md#step-3--promote-yourself-to-admin).

---

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Email link opens `localhost:3000`, "site can't be reached" | Site URL is still localhost, or the link is not on the allow-list | Part 1, Steps 1.1–1.2; then use a fresh email |
| Email link opens a Vercel login page | Deployment protection is on for Production | Part 1, Step 1.3 |
| "This link was opened in a different browser or device" | Default PKCE link opened elsewhere | Part 2 |
| "This link has expired" | Link older than its lifetime (1 hour for recovery) | Request a new link |
| "requested path is invalid" on the Supabase URL | The `redirect_to` is not allow-listed | Add the exact URL to Redirect URLs; wildcards must be `https://web1-*-mhts1.vercel.app/auth/callback` |
| Link lands on the site root with `?code=…` and nothing happens | The allow-list entry has a query string that does not match the request | Remove the query string from the entry; the site sends `https://<domain>/auth/callback` with nothing after it |
| "That email already has an account" | The address is already registered | Sign in, or use **Forgot password** |
| Google button does nothing, toast says "not enabled" | Google provider is off in Supabase | Part 3, Step 3.4 |
| Google shows "Error 400: redirect_uri_mismatch" | The redirect URI in Google Cloud is wrong | It must be `https://<project-ref>.supabase.co/auth/v1/callback`, nothing else |
| Google shows "Access blocked: app has not completed verification" | Consent screen is in Testing and the account is not a test user | Add the account under Test users, or publish the app |
| Google shows "This app isn't verified" | Consent screen not published | **Publish app**; the warning disappears once Google reviews it |
| "Unsupported provider" after choosing an account | Provider disabled between the click and the return | Enable Google in Supabase and retry |
| No confirmation email at all | Free-tier SMTP is rate-limited | Wait an hour, or confirm the user manually in Supabase → **Authentication → Users** |

## What the code already does

- The callback URL given to Supabase is always `https://<current-origin>/auth/callback`, with no
  query string, so it matches the Redirect URLs entry exactly.
- The destination (`next`) is stored in a ten-minute `SameSite=Lax` cookie when the flow starts, and
  the cookie is cleared as soon as the callback answers.
- `/auth/callback` accepts both link shapes (`?code=` and `?token_hash=…&type=…`), exchanges the
  one-time token for a session, and forwards to the stored destination.
- That destination is validated: it must be a path on this site. A link like
  `…/auth/callback?next=https://evil.example` is ignored and the visitor lands on `/account`.
- Failures are turned into a readable message on `/login` instead of a blank page.
- Password-recovery links always end on `/account/security`.
