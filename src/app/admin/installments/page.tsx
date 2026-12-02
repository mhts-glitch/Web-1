import { listInstallments } from "@/lib/repository/tradeins";
import { updateInstallmentAction } from "./actions";
import { QueueTable } from "@/components/admin/queue-table";
import { formatMoney } from "@/lib/currency";
import { getProductBySlug } from "@/lib/data/catalog";

export default async function AdminInstallmentsPage() {
  const applications = await listInstallments();

  return (
    <div>
      <h2 className="text-[17px] font-medium text-ivory">Installment applications</h2>
      <p className="mt-1 text-[12.5px] text-ivory/40">Review eligibility, confirm terms, then notify the client.</p>
      <div className="mt-5">
        <QueueTable
          rows={applications.map((application) => {
            const product = getProductBySlug(application.productSlug);
            return {
              id: application.id,
              reference: application.reference,
              customerName: application.customerName,
              phone: application.phone,
              countryCode: application.countryCode,
              summary: `${product?.name ?? application.productSlug} · ${application.depositPercent}% deposit · ${application.months} months`,
              estimate: `${formatMoney(application.monthlyLocal, application.currency, { showCode: true })} / month`,
              status: application.status,
              createdAt: application.createdAt
            };
          })}
          statuses={["submitted", "reviewing", "approved", "declined"]}
          onUpdate={async (id, status) =>
            updateInstallmentAction({ id, status: status as "submitted" | "reviewing" | "approved" | "declined" })
          }
        />
      </div>
    </div>
  );
}