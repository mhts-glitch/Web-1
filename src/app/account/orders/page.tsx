import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listOrdersForUser } from "@/lib/repository/orders";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/currency";
import { formatDate } from "@/lib/utils";

export default async function AccountOrdersPage() {
  const user = await requireUser();
  const orders = await listOrdersForUser(user.id).catch(() => []);

  return (
    <div>
      <h2 className="text-[17px] font-medium text-ivory">Order intents</h2>
      <p className="mt-1 text-[13px] text-ivory/40">
        Every reservation carries an MTS reference. Payment is confirmed personally by our team.
      </p>

      {orders.length === 0 ? (
        <div className="surface mt-6 p-8 text-center">
          <p className="text-[14px] text-ivory/50">No order intents yet.</p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/shop">Browse devices</Link>
          </Button>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {orders.map((order) => (
            <div key={order.id} className="surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[14px] font-medium text-ivory">{order.reference}</p>
                  <p className="mt-1 text-[11.5px] text-ivory/35">
                    {formatDate(order.createdAt)} · {order.paymentMethod} · {order.purchaseType}
                  </p>
                </div>
                <Badge variant={order.status === "delivered" ? "success" : order.status === "cancelled" ? "danger" : "gold"}>
                  {ORDER_STATUS_LABELS[order.status] ?? order.status}
                </Badge>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-3">
                <p className="text-[13.5px] text-ivory/80">
                  {formatMoney(order.totalLocal, order.currency)}
                  <span className="ml-2 text-[11px] text-ivory/30">${(order.totalUsdCents / 100).toLocaleString()} USD</span>
                </p>
                <div className="flex gap-4 text-[12px]">
                  <Link href={`/track?ref=${order.reference}`} className="text-champagne hover:text-champagne-light">
                    Track
                  </Link>
                  <Link href="/account/messages" className="text-ivory/50 hover:text-ivory">
                    Ask about this
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}