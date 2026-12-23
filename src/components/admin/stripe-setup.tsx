"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { setStripeLiveAction, setUpStripeAction, syncStripeCatalogAction } from "@/app/admin/payments/actions";
import type { GoLiveCheck, StripeSetupReport, StripeSetupState } from "@/lib/repository/stripe-admin";
import type { StripeMode } from "@/lib/stripe/core";

const LOST = "The connection dropped. Press the button again; it continues where it stopped.";

export function StripeSetup({ states, liveOn, checks }: { states: Record<StripeMode, StripeSetupState>; liveOn: boolean; checks: GoLiveCheck[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ModePanel mode="test" title="1. Test" state={states.test} missing="Add STRIPE_TEST_SECRET_KEY (sk_test_…) in Vercel, then redeploy." />
      <div className="grid content-start gap-4">
        <ModePanel mode="live" title="2. Live" state={states.live} missing="STRIPE_SECRET_KEY in Vercel must start with sk_live_ or rk_live_." />
        <GoLive on={liveOn} checks={checks} />
      </div>
    </div>
  );
}

function ModePanel({ mode, title, state, missing }: { mode: StripeMode; title: string; state: StripeSetupState; missing: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"setup" | "sync" | null>(null);
  const [synced, setSynced] = useState(state.synced);
  const [report, setReport] = useState<StripeSetupReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setUp() {
    setBusy("setup");
    setError(null);
    try {
      const result = await setUpStripeAction(mode);
      if (!result.ok) return setError(result.error);
      setReport(result.report);
      router.refresh();
    } catch {
      setError(LOST);
    } finally {
      setBusy(null);
    }
  }

  async function sync() {
    setBusy("sync");
    setError(null);
    try {
      for (;;) {
        const result = await syncStripeCatalogAction(mode);
        if (!result.ok) return setError(result.error);
        const { step } = result;
        setSynced(step.total - step.remaining);
        if (step.remaining === 0) break;
        // Stop rather than repeat the same failure for ever.
        if (step.errors.length > 0) return setError(`${step.remaining} products were not sent. ${step.errors.join(" ")}`);
      }
      toast.success("Every product and price is in Stripe.");
      router.refresh();
    } catch {
      setError(LOST);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="surface p-5">
      <h3 className="text-[13.5px] font-medium text-ivory">{title}</h3>
      <ul className="mt-3 space-y-2 text-[12px] text-ivory/65">
        <Row ok={state.key} label="Secret key" detail={state.key ? "In Vercel" : missing} />
        <Row ok={state.webhook} label="Webhook" detail={state.webhook ? "Connected" : "Press Set up"} />
        <Row ok={synced >= state.total} label="Catalog" detail={`${synced} of ${state.total} products in Stripe`} />
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="gold" disabled={!state.key || busy !== null} onClick={() => void setUp()}>
          {busy === "setup" ? <Loader2 className="size-4 animate-spin" /> : null} Set up
        </Button>
        <Button type="button" variant="outline" disabled={!state.key || busy !== null} onClick={() => void sync()}>
          {busy === "sync" ? <Loader2 className="size-4 animate-spin" /> : null}
          {busy === "sync" ? `Sending ${synced} of ${state.total}` : "Sync catalog"}
        </Button>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-ivory/35">
        Set up connects the webhook and turns on every payment method the account can have. Both buttons are safe to press again.
      </p>
      {error ? <p role="alert" className="mt-3 rounded-xl border border-red-400/25 bg-red-400/[0.06] px-3.5 py-2.5 text-[12px] text-red-100/85">{error}</p> : null}
      {report ? <Report report={report} /> : null}
    </section>
  );
}

function Row({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-center gap-3">
      <Badge variant={ok ? "success" : "warning"} className="shrink-0">{ok ? "Ready" : "To do"}</Badge>
      <span>
        <span className="text-ivory">{label}</span> · {detail}
      </span>
    </li>
  );
}

function Report({ report }: { report: StripeSetupReport }) {
  const { account } = report;
  return (
    <div className="mt-4 space-y-2 border-t border-white/8 pt-4 text-[12px] leading-relaxed text-ivory/60">
      <p>
        <span className="text-ivory">{account.name}</span> · {account.country} · {account.currency} ·{" "}
        {account.chargesEnabled ? "can take payments" : "cannot take payments yet"} · {account.payoutsEnabled ? "payouts on" : "payouts off"}
        {account.due > 0 ? ` · Stripe needs ${account.due} more detail${account.due === 1 ? "" : "s"}` : ""}
      </p>
      <p>Webhook: {report.webhook}</p>
      <p>
        <span className="text-emerald-300">Ready ({report.ready.length}):</span> {report.ready.join(", ") || "none"}
      </p>
      {report.waiting.length > 0 ? (
        <p>
          <span className="text-amber-200">On, waiting for Stripe ({report.waiting.length}):</span> {report.waiting.join(", ")}. Open Stripe → Settings →
          Payment methods to finish these.
        </p>
      ) : null}
      {report.refused.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-ivory/70">Not available to this account ({report.refused.length})</summary>
          <ul className="mt-1.5 space-y-1 text-ivory/45">
            {report.refused.map((entry) => (
              <li key={entry.name}>
                {entry.name}: {entry.reason}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function GoLive({ on, checks }: { on: boolean; checks: GoLiveCheck[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const ready = checks.every((check) => check.ok);

  async function change() {
    setBusy(true);
    try {
      const result = await setStripeLiveAction(!on);
      if (!result.ok) return void toast.error(result.error);
      toast.success(on ? "Online payment is closed for buyers." : "Buyers outside Africa can now pay online.");
      router.refresh();
    } catch {
      toast.error("The connection dropped. Reload the page to see the current state.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`surface p-5 ${on ? "border-emerald-400/40" : ""}`}>
      <h3 className="flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-ivory">
        3. Accept real payments <Badge variant={on ? "success" : "muted"}>{on ? "On" : "Off"}</Badge>
      </h3>
      <ul className="mt-3 space-y-2 text-[12px] text-ivory/65">
        {checks.map((check) => (
          <Row key={check.label} ok={check.ok} label={check.label} detail={check.ok ? "Done" : check.help} />
        ))}
      </ul>
      <Button type="button" variant={on ? "outline" : "gold"} className="mt-4" disabled={busy || (!on && !ready)} onClick={() => void change()}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : null}
        {on ? "Stop real payments" : "Accept real payments"}
      </Button>
    </section>
  );
}
