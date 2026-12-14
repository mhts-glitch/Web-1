import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResumeUsdcPayment } from "@/components/checkout/resume-usdc-payment";

export const metadata: Metadata = { title: "Complete your payment", robots: { index: false, follow: false } };

export default async function PayPage({
  params,
  searchParams
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ card?: string }>;
}) {
  const [{ reference }, query] = await Promise.all([params, searchParams]);
  const cardReturn = query.card === "return" ? "return" : query.card === "cancelled" ? "cancelled" : null;
  const ref = reference.toUpperCase();
  if (!/^MTS-ORD-\d{4}-[A-HJ-NP-Z2-9]{8}$/.test(ref)) notFound();
  return (
    <div className="pt-[68px]">
      <div className="container-luxury max-w-2xl py-12">
        <p className="eyebrow">Order {ref}</p>
        <h1 className="display mt-4 text-[clamp(1.8rem,4vw,2.6rem)]">Complete your payment.</h1>
        <div className="mt-8">
          <ResumeUsdcPayment reference={ref} cardReturn={cardReturn} />
        </div>
      </div>
    </div>
  );
}
