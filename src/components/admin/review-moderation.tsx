"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Loader2, MessageCircle, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { COMPANY } from "@/lib/constants";
import { decideReviewAction, reviewNoticeText } from "@/app/admin/reviews/actions";

type QueueRow = {
  id: string;
  customerName: string;
  country: string;
  rating: number;
  title: string;
  body: string;
  productName: string | null;
  orderReference: string | null;
  email: string | null;
  createdAt: string;
};

export function ReviewModeration({ rows }: { rows: QueueRow[] }) {
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  function decide(row: QueueRow, decision: "publish" | "reject") {
    setBusyId(row.id);
    startTransition(async () => {
      const result = await decideReviewAction({ id: row.id, decision });
      if (result.ok) {
        toast.success(
          decision === "reject" ? "Rejected" : result.verified ? "Published as verified" : "Published without the Verified badge: no delivered order has this reference"
        );
        if (row.orderReference) {
          const text = await reviewNoticeText(row.orderReference, decision === "publish" ? "published" : "rejected");
          window.open(`${COMPANY.whatsappBase}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
        }
      } else {
        toast.error(result.error ?? "Update failed");
      }
      setBusyId(null);
    });
  }

  if (rows.length === 0) {
    return (
      <div className="surface p-8 text-center">
        <p className="text-[13.5px] text-ivory/60">No reviews awaiting verification.</p>
        <p className="mt-1.5 text-[11.5px] text-ivory/30">
          New submissions appear here with the order reference the customer supplied.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.id} className="surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="flex gap-0.5">
                  {Array.from({ length: row.rating }).map((_, index) => (
                    <Star key={index} className="size-3 fill-champagne text-champagne" />
                  ))}
                </span>
                <Badge variant="warning">pending</Badge>
              </div>
              <p className="mt-2 text-[14px] font-medium text-ivory">{row.title}</p>
              <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-ivory/50">{row.body}</p>
              <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ivory/35">
                <span>{row.customerName}</span>
                <span>{row.country}</span>
                {row.productName ? <span>{row.productName}</span> : null}
                <span className="font-mono text-champagne/70">{row.orderReference ?? "no reference"}</span>
                {row.email ? <span className="text-ivory/25">{row.email}</span> : null}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" variant="gold" disabled={pending} onClick={() => decide(row, "publish")}>
                {busyId === row.id ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Publish
              </Button>
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => decide(row, "reject")}>
                <X className="size-3.5" /> Reject
              </Button>
            </div>
          </div>
          <p className="mt-3 flex items-center gap-1.5 border-t border-white/8 pt-3 text-[10.5px] text-ivory/25">
            <MessageCircle className="size-3" /> Publishing opens a pre-written WhatsApp update for this customer.
          </p>
        </div>
      ))}
    </div>
  );
}
