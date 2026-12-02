import { listTradeIns } from "@/lib/repository/tradeins";
import { updateTradeInAction } from "./actions";
import { QueueTable } from "@/components/admin/queue-table";
import { formatMoney } from "@/lib/currency";

export default async function AdminTradeInsPage() {
  const requests = await listTradeIns();

  return (
    <div>
      <h2 className="text-[17px] font-medium text-ivory">Trade-in reviews</h2>
      <p className="mt-1 text-[12.5px] text-ivory/40">
        Indicative ranges are generated automatically. Confirm the final figure after inspection.
      </p>
      <div className="mt-5">
        <QueueTable
          rows={requests.map((request) => ({
            id: request.id,
            reference: request.reference,
            customerName: request.customerName,
            phone: request.phone,
            countryCode: request.countryCode,
            summary: `${request.currentBrand} ${request.currentModel} · ${request.storage} · battery ${request.batteryHealth}% · screen ${request.screenCondition}`,
            estimate: `${formatMoney(request.estimateMinUsdCents / 100, "USD")} – ${formatMoney(request.estimateMaxUsdCents / 100, "USD")}`,
            status: request.status,
            createdAt: request.createdAt
          }))}
          statuses={["submitted", "reviewing", "approved", "declined", "completed"]}
          onUpdate={async (id, status) =>
            updateTradeInAction({ id, status: status as "submitted" | "reviewing" | "approved" | "declined" | "completed" })
          }
        />
      </div>
    </div>
  );
}