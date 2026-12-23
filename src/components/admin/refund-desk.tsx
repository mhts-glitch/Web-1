"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { refundStripeAction } from "@/app/admin/payments/actions";

export type RefundRow = {
  id: string;
  reference: string;
  test: boolean;
  status: string;
  customerName: string;
  method: string;
  paidAt: string;
  amountUsdCents: number;
  refundedUsdCents: number;
  /** What the refund window says today, in words. */
  window: string;
  windowOpen: boolean;
  note: string | null;
  dashboardUrl: string | null;
};

const usd = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const TONE: Record<string, "success" | "warning" | "danger" | "muted"> = { paid: "success", processing: "warning", review: "danger", disputed: "danger", failed: "danger" };

export function RefundDesk({ rows, canRefund }: { rows: RefundRow[]; canRefund: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  if (rows.length === 0) return <p className="mt-3 text-[12px] text-ivory/40">No Stripe payments yet.</p>;
  return (
    <ul className="mt-3 divide-y divide-white/5">
      {rows.map((row) => {
        const left = row.amountUsdCents - row.refundedUsdCents;
        const refundable = canRefund && left > 0 && ["paid", "review", "partially_refunded"].includes(row.status);
        return (
          <li key={row.id} className="py-3 text-[12px]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-[210px] flex-1">
                <p className="text-ivory">
                  {row.reference} {row.test ? <span className="text-[10px] text-sky-300">TEST</span> : null}
                </p>
                <p className="text-ivory/45">
                  {row.customerName} · {row.method} · {row.paidAt}
                </p>
              </div>
              <div className="text-ivory/65">
                {usd(row.amountUsdCents)}
                {row.refundedUsdCents > 0 ? <span className="block text-ivory/40">{usd(row.refundedUsdCents)} refunded</span> : null}
              </div>
              <Badge variant={TONE[row.status] ?? "muted"}>{row.status.replace(/_/g, " ")}</Badge>
              <span className={row.windowOpen ? "text-emerald-200/80" : "text-ivory/45"}>{row.window}</span>
              {row.dashboardUrl ? (
                <a href={row.dashboardUrl} target="_blank" rel="noopener noreferrer" className="text-champagne hover:text-champagne-light">
                  Open in Stripe
                </a>
              ) : null}
              {refundable ? (
                <Button type="button" variant="outline" size="sm" onClick={() => setOpen(open === row.id ? null : row.id)}>
                  {open === row.id ? "Close" : "Refund"}
                </Button>
              ) : null}
            </div>
            {row.note ? <p className="mt-2 text-amber-100/80">{row.note}</p> : null}
            {open === row.id && refundable ? <RefundForm row={row} left={left} onDone={() => setOpen(null)} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

function RefundForm({ row, left, onDone }: { row: RefundRow; left: number; onDone: () => void }) {
  const router = useRouter();
  const [part, setPart] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const amount = part.trim() ? Number(part) : null;
  const valid = reason.trim().length >= 3 && (amount === null || (amount > 0 && Math.round(amount * 100) <= left));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    try {
      const result = await refundStripeAction({ paymentId: row.id, amountUsd: amount, reason });
      if (!result.ok) return void toast.error(result.error);
      toast.success(`${usd(result.refundedUsdCents)} refunded on ${row.reference}.`);
      onDone();
      router.refresh();
    } catch {
      toast.error("The connection dropped. Reload the page and check the refunded amount before trying again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 grid gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:grid-cols-[1fr_160px_auto] sm:items-end">
      <div>
        <Label htmlFor={`refund-reason-${row.id}`}>Reason</Label>
        <Input id={`refund-reason-${row.id}`} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-2" placeholder="e.g. Buyer returned the phone" required />
      </div>
      <div>
        <Label htmlFor={`refund-amount-${row.id}`}>Part refund, USD</Label>
        <Input id={`refund-amount-${row.id}`} type="number" min="0.01" step="0.01" max={left / 100} value={part} onChange={(event) => setPart(event.target.value)} className="mt-2" placeholder="Empty = all" />
      </div>
      <Button type="submit" variant="gold" disabled={!valid || busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : null} Refund {usd(amount === null || !valid ? left : Math.round(amount * 100))}
      </Button>
    </form>
  );
}
