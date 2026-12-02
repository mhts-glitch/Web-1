import { listAllOrders } from "@/lib/repository/orders";
import { OrderPipeline } from "@/components/admin/order-pipeline";

export default async function AdminOrdersPage() {
  const orders = await listAllOrders();

  return (
    <div>
      <div className="mb-5">
        <h2 className="text-[17px] font-medium text-ivory">CRM pipeline</h2>
        <p className="mt-1 text-[12.5px] text-ivory/40">
          Move an intent through fulfilment. Status changes are audited and visible to the customer on their tracking page.
        </p>
      </div>
      <OrderPipeline orders={orders} />
    </div>
  );
}