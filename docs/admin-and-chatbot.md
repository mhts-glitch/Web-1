# Operator guide — admin console & AI concierge

Two things have to be true before either works: the site must be deployed with Supabase
credentials, and your account must be marked `admin`. Nothing in this guide requires code
changes.

For email confirmation, password-reset links and "Continue with Google", see
[Email confirmation, Google sign-in & sign-up](google-auth-setup.md).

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
   If the link opens `localhost:3000`, a Vercel login page, or fails on another device, follow
   [Email confirmation, Google sign-in & sign-up](google-auth-setup.md) — it is a one-time
   dashboard setup.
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
| Confirmation or reset email opens `localhost:3000` | Supabase Site URL / Redirect URLs not set | [google-auth-setup.md](google-auth-setup.md), Part 1 |
| "Continue with Google" fails | Google provider not configured | [google-auth-setup.md](google-auth-setup.md), Part 3 |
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

### Enabling it with Groq (free plan) — recommended

1. Go to **console.groq.com/keys** → **Create API Key**. Copy it; it starts with `gsk_` and is
   shown only once.
2. In Vercel → your project → **Settings → Environment Variables**, add for
   **Production** (and Preview if you use previews):

   | Variable | Value |
   | --- | --- |
   | `GROQ_API_KEY` | `gsk_...` |
   | `GROQ_MODEL` | `openai/gpt-oss-120b` (or `openai/gpt-oss-20b` for lower latency) |
   | `AI_PROVIDER` | `groq` |

   Do not add `NEXT_PUBLIC_` to any of these.
3. **Redeploy** (Deployments → ⋯ → Redeploy). Environment variables are read at build time
   for `NEXT_PUBLIC_*` and at request time for secrets, but a redeploy is the reliable way to
   guarantee the new key is live.
4. Verify with the built-in health check — this makes one tiny real request and reports
   exactly what happened:

   ```
   https://<your-domain>/api/ai/health?key=<CRON_SECRET>
   ```

   A healthy response looks like:

   ```json
   { "ok": true, "provider": "groq", "model": "openai/gpt-oss-120b", "latencyMs": 812, "sample": "ready" }
   ```

   Common failures and their meaning:

   | Response | Meaning | Fix |
   | --- | --- | --- |
   | `configured: false` | No key found | Add `GROQ_API_KEY`, redeploy |
   | `401` / "invalid api key" | Key rejected | Recreate at console.groq.com/keys; check you pasted the whole key |
   | `404` / model error | Model id unavailable on your plan | Set `GROQ_MODEL=openai/gpt-oss-20b` |
   | `429` | Free-tier limit (30 req/min, 1,000 req/day) | Wait, or switch model |
   | `401 Unauthorized` from the health route | Missing/wrong `?key=` | Use your `CRON_SECRET` |

5. Then open the site, click the chat bubble and ask "what iPhones do you have under $800?".
   `/admin/settings` shows `groq · openai/gpt-oss-120b` once it resolves.

**Free-plan facts worth knowing:** Groq retired the Llama models from the free tier in August
2026, so `llama-3.3-70b-versatile` will fail with a model error even though most tutorials
still use it. The free chat models are `openai/gpt-oss-120b`, `openai/gpt-oss-20b` and
`qwen/qwen3.8-27b`, each capped at 30 requests/minute, 1,000 requests/day and 200,000 tokens/day.
8,000 tokens/minute is the limit you will hit first on long conversations, because the system
prompt carries the catalogue. To stay under it the prompt sends a compact catalogue summary
rather than every variant.

### Alternative providers

- **OpenAI** — `OPENAI_API_KEY`, optional `OPENAI_MODEL` (default `gpt-4.1-mini`).
- **Anthropic** — `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL` (default `claude-sonnet-4-5`).

Set `AI_PROVIDER` to `groq`, `openai` or `anthropic` when more than one key is present;
otherwise the first configured key wins in that order.

### Behaviour you should know

- **Provider failover** — if Groq returns an error the widget shows the handoff button
  rather than a dead conversation. The detail lands in the Vercel function logs prefixed
  `[mahandi] AI chat failed`.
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

Remove `GROQ_API_KEY` (and any other AI key), then redeploy. The widget falls back to the WhatsApp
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
