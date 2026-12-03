# Operator guide — admin console & AI concierge

Two things have to be true before either works: the site must be deployed with Supabase
credentials, and your account must be marked `admin`. Nothing in this guide requires code
changes.

---

## 1. Admin access

### Step 1 — make sure auth is live

The admin console is protected by Supabase Auth, so it only opens on a deployment that has
Supabase configured. On Vercel with the Supabase integration enabled, that is automatic.
You can confirm on **your own** admin page later, but before first login check the build:

- In Vercel → your project → **Settings → Environment Variables**, confirm
  `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (or the `NEXT_PUBLIC_` variants) exist for
  **Production**. Preview is optional but recommended.
- If you ever see "Local mode" in the console header, the service key is missing — admin
  pages will be read-only.

### Step 2 — create your account

1. Go to `https://<your-domain>/register`.
2. Sign up with the email you want to use as the owner account (e.g.
   `Mahanditechsuppliers@gmail.com`) and a strong password.
3. Supabase sends a confirmation email. Click the link; you land back on the site signed in.
4. If the email never arrives, open Supabase → **Authentication → Users**, find your row and
   use **Confirm email** manually. (Free-tier SMTP is rate-limited to a few messages per hour.)

### Step 3 — promote yourself to admin

A new signup is a `customer` and is redirected away from `/admin` on purpose. Promotion is a
single SQL statement, run in Supabase → **SQL Editor** → **New query**:

```sql
update profiles
set role = 'admin'
where id = (select id from auth.users where email = 'Mahanditechsuppliers@gmail.com');
```

Run it, then sign out and back in on the site (the session caches the old role for a moment).
You should now reach `/admin`.

Useful variants:

```sql
-- give a colleague the staff role (sees queues, cannot change settings)
update profiles set role = 'staff'
where id = (select id from auth.users where email = 'staff@example.com');

-- list everyone and their roles
select u.email, p.role, p.full_name, u.created_at
from auth.users u left join profiles p on p.id = u.id
order by u.created_at desc;
```

### Step 4 — what you can do in the console

| Page | Purpose |
| --- | --- |
| `/admin` | Revenue, pipeline, conversion funnel, country mix |
| `/admin/orders` | Every order intent, status transitions, customer WhatsApp link |
| `/admin/inventory` | Stock levels per variant |
| `/admin/trade-ins` | Approve or decline trade-in valuations |
| `/admin/installments` | Installment applications and decisions |
| `/admin/messages` | Chat threads from the site assistant |
| `/admin/reviews` | **Publish or reject customer reviews** |
| `/admin/media` | Asset inventory and URL verification |
| `/admin/settings` | Exchange rates, country matrix, runtime configuration panel |

The **runtime configuration** panel on `/admin/settings` is the fastest way to diagnose a
deployment: it lists, for each requirement, which environment variable supplied the value
(names only, never secrets). Anything reading `missing` is the thing to fix in Vercel.

### If login fails

| Symptom | Cause | Fix |
| --- | --- | --- |
| Redirected to `/login` immediately | Not signed in, or auth env vars missing | Sign in; check Supabase env vars for Production |
| `/account?error=forbidden` | Signed in as a customer | Run the `update profiles` statement above, then re-login |
| "Invalid login credentials" | Wrong password, or account never confirmed | Reset password; confirm the user in Supabase |
| Console header says "Local mode" | Service role key missing | Add `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEY`, redeploy |

---

## 2. The AI concierge

The chat widget in the bottom-right corner is provider-agnostic: it speaks to OpenAI or
Anthropic depending on which key is present. Without a key it does not break — it degrades to
a scripted assistant that hands every conversation to WhatsApp.

### What it knows

The system prompt (`src/lib/ai/prompt.ts`) is rebuilt per request with live data, so answers
match the current catalogue and your visitor's currency:

- the visitor's country, city and currency (from their region cookie),
- the current exchange rates including your margin,
- the full device list with prices, storage and condition,
- delivery rules, courier options and current offers,
- your contact details and payment methods per country.

It is instructed never to quote a price not in that context, never to promise a discount, and
to hand off to a human for refunds, disputes, damaged goods, wholesale and customs problems.

### Enabling it

1. Get an API key:
   - **OpenAI** — platform.openai.com → API keys. Set `OPENAI_API_KEY` and optionally
     `OPENAI_MODEL` (default `gpt-4.1-mini`).
   - **Anthropic** — console.anthropic.com → API keys. Set `ANTHROPIC_API_KEY` and optionally
     `ANTHROPIC_MODEL` (default `claude-sonnet-4-5`).
2. Set `AI_PROVIDER` to `openai` or `anthropic` if you configure both; otherwise the key that
   exists wins.
3. Add the variables in Vercel for **Production and Preview**, then redeploy.
4. Verify: open the site, click the chat bubble, ask "what iPhones do you have under $800?".
   Confirm `/admin/settings` shows the provider name. If the panel says *not configured*, the
   key did not reach the build.

### Behaviour you should know

- **Rate limit** — 20 messages per minute per IP. Behind Upstash/KV it is shared across
  instances; without it the limit is per-instance (weaker, still useful).
- **Streaming** — replies stream token by token; `maxDuration` is 45s, well inside Hobby's
  300s ceiling.
- **Escalation** — when a message matches the handoff patterns, the assistant stops selling
  and offers a WhatsApp link with the conversation context pre-filled.
- **Cost control** — the model only sees the catalogue summary and the last 30 turns, and
  every request carries a hard message cap. A typical conversation costs a fraction of a cent.
- **Nigerian/AI disclosure** — keep the small "AI assistant" label visible. It is honest and
  it measurably improves trust conversion.

### When a customer asks something the bot cannot answer

The thread is available at `/admin/messages`. Reply there, or use the WhatsApp link on the
thread to continue on your own phone — the transcript stays attached to the reference.

### Turning it off

Remove `AI_PROVIDER` and both keys, then redeploy. The widget falls back to the WhatsApp
handoff with no code change.

---

## 3. Reviews — how the wall updates

1. A customer submits the form on `/reviews` with their order reference and email.
2. The review is stored with status `pending` — not visible publicly.
3. `/admin/reviews` shows it with the reference they supplied.
4. **Publish** verifies it, makes it live on `/reviews`, the home page and `/trust`, and opens
   a pre-written WhatsApp message announcing it to that customer.
5. **Reject** opens a message asking them to confirm the reference.

The status lookup on `/reviews` (reference + email) lets a reviewer check progress without
contacting you.
