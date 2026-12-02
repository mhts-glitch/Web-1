"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

type Row = {
  id: string;
  reference: string;
  customerName: string;
  phone: string;
  countryCode: string;
  summary: string;
  estimate: string;
  status: string;
  createdAt: string;
};

export function QueueTable({
  rows,
  statuses,
  onUpdate
}: {
  rows: Row[];
  statuses: string[];
  onUpdate: (id: string, status: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [pending, startTransition] = useTransition();

  function update(id: string, status: string) {
    startTransition(async () => {
      const result = await onUpdate(id, status);
      if (result.ok) toast.success("Queue updated");
      else toast.error(result.error ?? "Update failed");
    });
  }

  if (rows.length === 0) {
    return <div className="surface p-8 text-center text-[13px] text-ivory/40">Nothing in this queue yet.</div>;
  }

  return (
    <div className="space-y-2.5">
      {rows.map((row) => (
        <div key={row.id} className="surface flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[12.5px] font-medium text-ivory">{row.reference}</p>
              <Badge variant={row.status === "approved" || row.status === "completed" ? "success" : row.status === "declined" ? "danger" : "gold"}>
                {row.status}
              </Badge>
            </div>
            <p className="mt-1 truncate text-[11.5px] text-ivory/45">
              {row.customerName} · {row.countryCode} · {row.summary}
            </p>
            <p className="mt-0.5 text-[10.5px] text-ivory/25">{formatDate(row.createdAt)} · {row.estimate}</p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`https://wa.me/${row.phone.replace(/\D/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`WhatsApp ${row.customerName}`}
              className="grid size-8 place-items-center rounded-lg border border-white/10 text-ivory/50 hover:text-emerald-300"
            >
              <MessageSquare className="size-3.5" />
            </a>
            <select
              value={row.status}
              disabled={pending}
              onChange={(event) => update(row.id, event.target.value)}
              aria-label="Update status"
              className="rounded-lg border border-white/10 bg-graphite px-2 py-1.5 text-[11px] text-ivory/70 focus:outline-none"
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>
      ))}
    </div>
  );
}