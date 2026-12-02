import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getRateSettings } from "@/lib/rates";
import { convertUsdCents, formatMoney } from "@/lib/currency";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

type Row = {
  id: string;
  reference: string;
  current_model: string;
  storage: string;
  status: string;
  estimate_min_usd_cents: number;
  estimate_max_usd_cents: number;
  created_at: string;
};

export default async function AccountTradeInsPage() {
  const user = await requireUser("/account/trade-ins");
  const admin = getSupabaseAdminClient();
  const rates = await getRateSettings();

  let tradeIns: Row[] = [];
  if (admin) {
    const { data } = await admin
      .from("trade_in_requests")
      .select("id, reference, current_model, storage, status, estimate_min_usd_cents, estimate_max_usd_cents, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    tradeIns = (data ?? []) as Row[];
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-[17px] font-medium text-ivory">Trade-in valuations</h2>
        <p className="mt-1 text-[13px] text-ivory/40">Indicative ranges until inspection is complete.</p>
        {tradeIns.length === 0 ? (
          <div className="surface mt-6 p-8 text-center">
            <p className="text-[14px] text-ivory/50">No trade-in requests yet.</p>
            <Button asChild variant="outline" className="mt-5">
              <Link href="/trade-in">Value my device</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {tradeIns.map((row) => (
              <div key={row.id} className="surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[13.5px] text-ivory">{row.reference}</p>
                    <p className="mt-1 text-[11.5px] text-ivory/35">
                      {row.current_model} · {row.storage} · {formatDate(row.created_at)}
                    </p>
                  </div>
                  <Badge variant={row.status === "completed" ? "success" : row.status === "declined" ? "danger" : "gold"}>{row.status}</Badge>
                </div>
                <p className="mt-3 text-[13px] text-champagne-light">
                  {formatMoney(convertUsdCents(row.estimate_min_usd_cents, "USD", rates.rates), "USD")} –{" "}
                  {formatMoney(convertUsdCents(row.estimate_max_usd_cents, "USD", rates.rates), "USD")}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}