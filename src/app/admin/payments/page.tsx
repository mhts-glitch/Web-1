import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { isPayTestMode } from "@/lib/repository/payments";
import { getReceivingAddress } from "@/lib/repository/usdc";
import { listStripePayments, methodLabel } from "@/lib/repository/stripe";
import { goLiveChecks, isStripeLiveOn, stripeSetupState } from "@/lib/repository/stripe-admin";
import { refundWindow } from "@/lib/stripe/core";
import { formatDate } from "@/lib/utils";
import { StripeSetup } from "@/components/admin/stripe-setup";
import { RefundDesk, type RefundRow } from "@/components/admin/refund-desk";
import { cloudApiConfig } from "@/lib/broadcast";
import { PayTestToggle } from "@/components/admin/pay-test-toggle";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

type EventRow = {
  id: string;
  reference: string;
  method: "usdc" | "card";
  stage: string;
  outcome: "started" | "succeeded" | "failed" | "cancelled";
  provider: string | null;
  payment_method: string | null;
  reason: string | null;
  test: boolean;
  country: string | null;
  created_at: string;
};

async function loadEvents() {
  const admin = getSupabaseAdminClient();
  if (!admin) return { events: [] as EventRow[], ready: false };
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data, error } = await admin
    .from("payment_events")
    .select("id, reference, method, stage, outcome, provider, payment_method, reason, test, country, created_at")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(500);
  return { events: (data ?? []) as EventRow[], ready: !error };
}

const windowText = (deliveredAt: string | null) => {
  const { state, endsAt } = refundWindow(deliveredAt);
  if (state === "not-delivered") return "Not delivered yet";
  return `${state === "open" ? "Refund window ends" : "Refund window ended"} ${formatDate(endsAt!)}`;
};

function Check({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-start gap-3 py-2">
      <Badge variant={ok ? "success" : "warning"}>{ok ? "Ready" : "Not set"}</Badge>
      <span>
        <span className="block text-[12.5px] text-ivory">{label}</span>
        <span className="block text-[11.5px] leading-relaxed text-ivory/40">{detail}</span>
      </span>
    </li>
  );
}

export default async function AdminPaymentsPage() {
  const me = await requireAdmin();
  const [testMode, { events, ready }, payments, test, liveState, liveOn, checks] = await Promise.all([
    isPayTestMode(me),
    loadEvents(),
    listStripePayments(),
    stripeSetupState("test"),
    stripeSetupState("live"),
    isStripeLiveOn(),
    goLiveChecks()
  ]);
  const owner = me.role === "admin";
  const refundRows: RefundRow[] = payments.rows.map((row) => ({
    id: row.id,
    reference: row.reference,
    test: row.test,
    status: row.status,
    customerName: row.customerName,
    method: [methodLabel(row.method), row.card_brand].filter(Boolean).join(" · "),
    paidAt: formatDate(row.paid_at ?? row.created_at, { dateStyle: "medium", timeStyle: "short" }),
    amountUsdCents: row.amount_usd_cents,
    refundedUsdCents: row.refunded_usd_cents,
    window: windowText(row.deliveredAt),
    windowOpen: refundWindow(row.deliveredAt).state !== "closed",
    note: row.note,
    dashboardUrl: row.payment_intent_id ? `https://dashboard.stripe.com/${row.test ? "test/" : ""}payments/${row.payment_intent_id}` : null
  }));
  const live = events.filter((event) => !event.test);

  // Attempts that ended: succeeded, failed or cancelled (live buyers only).
  const groups = new Map<string, { succeeded: number; failed: number; cancelled: number }>();
  for (const event of live) {
    if (event.outcome === "started") continue;
    const key = [event.method === "card" ? "Online" : "USDC", event.provider, event.payment_method].filter(Boolean).join(" · ");
    const entry = groups.get(key) ?? { succeeded: 0, failed: 0, cancelled: 0 };
    entry[event.outcome] += 1;
    groups.set(key, entry);
  }
  const reasons = new Map<string, number>();
  for (const event of live) {
    if (event.outcome !== "failed" || !event.reason) continue;
    const key = event.reason.slice(0, 90);
    reasons.set(key, (reasons.get(key) ?? 0) + 1);
  }
  const topReasons = [...reasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[17px] font-medium text-ivory">Payments</h2>
        <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ivory/40">
          Online payment through Stripe for buyers outside Africa, with USDC as an extra choice in the US and Europe. Every failed or
          cancelled attempt is listed here, and the team is alerted in the Inbox{cloudApiConfig() && process.env.PAYMENT_ALERT_PHONE ? " and on WhatsApp" : ""}.
        </p>
      </div>

      <div className={`surface p-5 ${testMode ? "border-sky-400/40" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-[13.5px] font-medium text-ivory">
              Test mode <Badge variant={testMode ? "success" : "muted"}>{testMode ? "On in this browser" : "Off"}</Badge>
            </h3>
            <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-ivory/45">
              Lets you try the whole payment flow from Kenya (or anywhere) without real money. Only your browser sees it; buyers are
              not affected. Orders you place are marked &quot;[TEST ORDER - do not ship]&quot;.
            </p>
          </div>
          <PayTestToggle on={testMode} />
        </div>
        <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-[12px] leading-relaxed text-ivory/55">
          <li>Turn test mode on, then open any phone on the site. A Buy now button appears on its page, and in the bag too.</li>
          <li>
            Press Buy now, fill in your details, then press Pay. On Stripe&apos;s page use card{" "}
            <code className="font-mono text-ivory/75">4242 4242 4242 4242</code>, any future date, any CVC, and an address outside Africa.
          </li>
          <li>
            To see a decline, use <code className="font-mono text-ivory/75">4000 0000 0000 0002</code>. For a bank approval step, use{" "}
            <code className="font-mono text-ivory/75">4000 0025 0000 3155</code>.
          </li>
          <li>
            USDC: add a phone to your bag, go to checkout, choose USDC, reserve, press Pay and sign in with your email. Get free test USDC for your wallet address on{" "}
            <a href="https://faucet.circle.com" target="_blank" rel="noopener noreferrer" className="text-champagne hover:text-champagne-light">faucet.circle.com</a>{" "}
            (network: Base Sepolia), then press Pay again. The top-up window runs in sandbox mode.
          </li>
          <li>Check the order turns Paid in Orders, an alert lands in the Inbox, and the payment shows below. Then refund it there.</li>
        </ol>
      </div>

      {payments.ready ? (
        owner ? (
          <StripeSetup states={{ test, live: liveState }} liveOn={liveOn} checks={checks} />
        ) : null
      ) : (
        <p className="surface border-amber-400/30 p-5 text-[12.5px] text-amber-100/80">
          Stripe needs one database update first. Open{" "}
          <Link href="/admin/database" className="text-champagne hover:text-champagne-light">
            Admin → Database
          </Link>{" "}
          and run 0013_stripe_payments.
        </p>
      )}

      <div className="surface p-5">
        <h3 className="text-[13.5px] font-medium text-ivory">Payments and refunds</h3>
        <p className="mt-1 text-[12px] leading-relaxed text-ivory/45">
          Buyers can ask for a refund within 3 days of delivery, counted from when you mark the order Delivered. Money goes back the way
          the buyer paid. {owner ? "" : "Only the owner can refund."}
        </p>
        <RefundDesk rows={refundRows} canRefund={owner} />
      </div>

      <div className="surface p-5">
        <h3 className="text-[13.5px] font-medium text-ivory">Other setup</h3>
        <ul className="mt-2 divide-y divide-white/5">
          <Check ok={ready} label="Payment log" detail="Migration 0012_online_payments, the log of payment attempts (Admin → Database)." />
          <Check ok={Boolean(getReceivingAddress())} label="USDC wallet" detail="USDC_RECEIVING_ADDRESS: the wallet on Base that receives payments." />
          <Check
            ok={Boolean(getReceivingAddress({ test: true }))}
            label="USDC test wallet"
            detail="USDC_TEST_RECEIVING_ADDRESS (optional; defaults to the live wallet, on the Base Sepolia test network)."
          />
          <Check
            ok={Boolean(cloudApiConfig() && process.env.PAYMENT_ALERT_PHONE)}
            label="WhatsApp alerts"
            detail="PAYMENT_ALERT_PHONE plus the WhatsApp Cloud API. Inbox alerts work without it."
          />
        </ul>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="surface p-5">
          <h3 className="text-[13.5px] font-medium text-ivory">Results by route (30 days, real buyers)</h3>
          {groups.size === 0 ? (
            <p className="mt-3 text-[12px] text-ivory/40">No payment attempts yet.</p>
          ) : (
            <table className="mt-3 w-full text-left text-[12px]">
              <thead>
                <tr className="text-[10px] uppercase tracking-[0.14em] text-ivory/30">
                  <th className="py-1.5 font-normal">Route</th>
                  <th className="py-1.5 font-normal">Paid</th>
                  <th className="py-1.5 font-normal">Failed</th>
                  <th className="py-1.5 font-normal">Cancelled</th>
                </tr>
              </thead>
              <tbody>
                {[...groups.entries()].map(([key, value]) => (
                  <tr key={key} className="border-t border-white/5">
                    <td className="py-1.5 text-ivory/75">{key}</td>
                    <td className="py-1.5 text-emerald-300">{value.succeeded}</td>
                    <td className="py-1.5 text-rose-300">{value.failed}</td>
                    <td className="py-1.5 text-ivory/50">{value.cancelled}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="surface p-5">
          <h3 className="text-[13.5px] font-medium text-ivory">Top failure reasons</h3>
          {topReasons.length === 0 ? (
            <p className="mt-3 text-[12px] text-ivory/40">No failures recorded.</p>
          ) : (
            <ul className="mt-3 space-y-1.5 text-[12px]">
              {topReasons.map(([reason, count]) => (
                <li key={reason} className="flex justify-between gap-3">
                  <span className="text-ivory/65">{reason}</span>
                  <span className="text-ivory/40">{count}×</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="surface overflow-x-auto">
        <h3 className="px-5 pt-5 text-[13.5px] font-medium text-ivory">Recent attempts</h3>
        <table className="mt-3 w-full min-w-[760px] text-left text-[12px]">
          <thead>
            <tr className="border-b border-white/8 text-[10px] uppercase tracking-[0.14em] text-ivory/30">
              <th className="px-5 py-2.5 font-normal">Time</th>
              <th className="px-5 py-2.5 font-normal">Order</th>
              <th className="px-5 py-2.5 font-normal">Route</th>
              <th className="px-5 py-2.5 font-normal">Step</th>
              <th className="px-5 py-2.5 font-normal">Result</th>
              <th className="px-5 py-2.5 font-normal">Reason</th>
            </tr>
          </thead>
          <tbody>
            {events.slice(0, 80).map((event) => (
              <tr key={event.id} className="border-b border-white/5 align-top">
                <td className="whitespace-nowrap px-5 py-2.5 text-ivory/45">
                  {new Date(event.created_at).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Nairobi" })}
                </td>
                <td className="px-5 py-2.5">
                  <Link href="/admin/orders" className="text-champagne hover:text-champagne-light">
                    {event.reference}
                  </Link>
                  {event.test ? <span className="ml-1.5 text-[10px] text-sky-300">TEST</span> : null}
                  {event.country ? <span className="ml-1.5 text-[10px] text-ivory/35">{event.country}</span> : null}
                </td>
                <td className="px-5 py-2.5 text-ivory/65">
                  {[event.method === "card" ? "Online" : "USDC", event.provider, event.payment_method].filter(Boolean).join(" · ")}
                </td>
                <td className="px-5 py-2.5 text-ivory/50">{event.stage}</td>
                <td className="px-5 py-2.5">
                  <Badge variant={event.outcome === "succeeded" ? "success" : event.outcome === "failed" ? "danger" : event.outcome === "cancelled" ? "warning" : "muted"}>
                    {event.outcome}
                  </Badge>
                </td>
                <td className="max-w-[320px] px-5 py-2.5 text-ivory/50">{event.reason ?? ""}</td>
              </tr>
            ))}
            {events.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-6 text-center text-ivory/35">
                  {ready ? "No attempts in the last 30 days." : "Run migration 0012_online_payments in Admin → Database first."}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
