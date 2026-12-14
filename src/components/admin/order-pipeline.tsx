"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { ExternalLink, MessageSquare, Phone } from "lucide-react";
import type { OrderIntent, OrderStatus } from "@/lib/types";
import { ORDER_STATUS_LABELS, COMPANY } from "@/lib/constants";
import { formatMoney } from "@/lib/currency";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";
import { updateOrderStatusAction } from "@/app/admin/orders/actions";

const COLUMNS: OrderStatus[] = ["pending-contact", "awaiting-payment", "paid", "shipped", "delivered", "cancelled"];

export function OrderPipeline({ orders }: { orders: OrderIntent[] }) {
  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<OrderIntent | null>(null);

  const columns = useMemo(
    () => COLUMNS.filter((status) => filter === "all" || status === filter),
    [filter]
  );

  function changeStatus(order: OrderIntent, status: OrderStatus) {
    startTransition(async () => {
      const result = await updateOrderStatusAction(order.reference, status);
      if (result.ok) toast.success(`${order.reference} → ${ORDER_STATUS_LABELS[status]}`);
      else toast.error(result.error ?? "Update failed");
    });
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cn(
            "rounded-full border px-3 py-1.5 text-[12px]",
            filter === "all" ? "border-ivory bg-ivory text-ink" : "border-white/12 text-ivory/55"
          )}
        >
          All stages
        </button>
        {COLUMNS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[12px]",
              filter === status ? "border-ivory bg-ivory text-ink" : "border-white/12 text-ivory/55"
            )}
          >
            {ORDER_STATUS_LABELS[status]}
          </button>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="surface p-8 text-center text-[13px] text-ivory/40">No order intents yet.</div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {columns.map((status) => {
            const list = orders.filter((order) => order.status === status);
            return (
              <div key={status} className="rounded-2xl border border-white/8 bg-white/[0.015] p-3">
                <div className="flex items-center justify-between px-1 py-1">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-ivory/45">{ORDER_STATUS_LABELS[status]}</p>
                  <span className="text-[11px] text-ivory/30">{list.length}</span>
                </div>
                <div className="mt-2 space-y-2">
                  {list.length === 0 ? (
                    <p className="px-1 py-3 text-[11.5px] text-ivory/20">Empty</p>
                  ) : (
                    list.map((order) => (
                      <div key={order.id} className="rounded-xl border border-white/8 bg-graphite p-3">
                        <div className="flex items-start justify-between gap-2">
                          <button type="button" onClick={() => setSelected(order)} className="text-left">
                            <p className="text-[12px] font-medium text-ivory">{order.reference}</p>
                            <p className="mt-0.5 text-[10.5px] text-ivory/35">
                              {order.customerName} · {order.countryCode}
                            </p>
                          </button>
                          <Badge variant="muted">{order.currency}</Badge>
                        </div>
                        <p className="mt-2 text-[12px] text-champagne-light">{formatMoney(order.totalLocal, order.currency)}</p>
                        <div className="mt-2 flex items-center gap-2">
                          <a
                            href={`https://wa.me/${order.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                              `Hello ${order.customerName}, this is ${COMPANY.shortName} regarding your order ${order.reference}.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="grid size-7 place-items-center rounded-lg border border-white/10 text-ivory/50 hover:text-emerald-300"
                            aria-label={`WhatsApp ${order.customerName}`}
                          >
                            <MessageSquare className="size-3.5" />
                          </a>
                          <a
                            href={`tel:${order.phone}`}
                            className="grid size-7 place-items-center rounded-lg border border-white/10 text-ivory/50 hover:text-ivory"
                            aria-label={`Call ${order.customerName}`}
                          >
                            <Phone className="size-3.5" />
                          </a>
                          <select
                            value={order.status}
                            onChange={(event) => changeStatus(order, event.target.value as OrderStatus)}
                            disabled={pending}
                            aria-label="Update order status"
                            className="ml-auto rounded-lg border border-white/10 bg-transparent px-1.5 py-1 text-[10.5px] text-ivory/60 focus:outline-none"
                          >
                            {COLUMNS.map((entry) => (
                              <option key={entry} value={entry} className="bg-graphite">
                                {ORDER_STATUS_LABELS[entry]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selected ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-ink/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-white/12 bg-graphite p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-ivory/35">Order detail</p>
                <h3 className="mt-1 text-[17px] text-ivory">{selected.reference}</h3>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-ivory/40 hover:text-ivory" aria-label="Close">
                ✕
              </button>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-3 text-[12.5px]">
              {[
                ["Customer", selected.customerName],
                ["Phone", selected.phone],
                ["Location", `${selected.city}, ${selected.countryCode}`],
                ["Payment", selected.paymentMethod],
                ["Purchase", selected.purchaseType],
                ["Created", formatDate(selected.createdAt)],
                ["Total", formatMoney(selected.totalLocal, selected.currency)],
                ["USD", `$${(selected.totalUsdCents / 100).toLocaleString()}`],
                ["FX", String(selected.unitsPerUsd)],
                ["Status", ORDER_STATUS_LABELS[selected.status] ?? selected.status]
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[10px] uppercase tracking-[0.14em] text-ivory/30">{label}</dt>
                  <dd className="mt-0.5 text-ivory/80">{value}</dd>
                </div>
              ))}
            </dl>
            {selected.trackingNote ? (
              <p className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] p-3 text-[12px] leading-relaxed text-emerald-100/75">
                {/ Transaction: https:\/\/[a-z.]*basescan\.org\/tx\/0x[0-9a-f]{64}$/i.test(selected.trackingNote) ? (
                  <>
                    {selected.trackingNote.split(" Transaction:")[0]}{" "}
                    <a
                      href={selected.trackingNote.split(" Transaction: ")[1]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-champagne underline-offset-4 hover:underline"
                    >
                      View transaction
                    </a>
                  </>
                ) : (
                  selected.trackingNote
                )}
              </p>
            ) : null}
            {selected.notes ? (
              <p className="mt-4 rounded-xl border border-white/8 bg-white/[0.02] p-3 text-[12px] text-ivory/55">{selected.notes}</p>
            ) : null}
            <div className="mt-5 flex gap-2">
              <a
                href={`https://wa.me/${selected.phone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#1fa855] py-2.5 text-[12.5px] text-white"
              >
                <MessageSquare className="size-3.5" /> WhatsApp
              </a>
              <a
                href={`/track?ref=${selected.reference}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/15 py-2.5 text-[12.5px] text-ivory/70"
              >
                <ExternalLink className="size-3.5" /> Customer view
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}