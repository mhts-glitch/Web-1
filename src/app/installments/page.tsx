import type { Metadata } from "next";
import { PageHero } from "@/components/layout/page-hero";
import { InstallmentCalculator } from "@/components/tools/installment-calculator";
import { Accordion, AccordionItem } from "@/components/ui/accordion";

export const metadata: Metadata = {
  title: "Installment plans for iPhone & Samsung",
  description:
    "Flexible deposits and 3–24 month installment plans on iPhone and Samsung Galaxy devices from MAHANDI TECH SUPPLIERS, Mombasa. Calculate your monthly payment in KES, UGX, RWF, ZMW, MWK or TZS."
};

export default async function InstallmentsPage({
  searchParams
}: {
  searchParams: Promise<{ device?: string }>;
}) {
  const { device } = await searchParams;

  return (
    <>
      <div className="pt-[68px]">
        <PageHero
          eyebrow="Installments"
          title="Own it in months. Not years."
          description="Set your deposit, choose a term, and see the exact monthly amount in your currency. Applications are reviewed personally, with no hidden fees — and outside Africa you can pay the deposit online by card on Stripe."
        />
      </div>
      <section className="container-luxury py-10">
        <InstallmentCalculator initialSlug={device} />
      </section>
      <section className="container-luxury max-w-3xl pb-16">
        <Accordion type="single" collapsible>
          <AccordionItem value="eligibility" trigger="Who can apply?">
            Residents of Kenya, Uganda, Rwanda, Tanzania, Zambia, Malawi and Zimbabwe aged 18+ with valid identification and a
            verifiable phone number. Approval considers deposit size, term, and documentation.
          </AccordionItem>
          <AccordionItem value="deposit" trigger="How much deposit do I need?">
            Deposits start at 10% of the device price and can go up to 90%. A larger deposit lowers the financed amount but the
            monthly figure is what most clients optimise for.
          </AccordionItem>
          <AccordionItem value="payment" trigger="How do I make monthly payments?">
            Monthly payments are made by arrangement with our team — via M-Pesa, mobile money, or bank transfer depending on your
            country. You will receive a written schedule with your application approval. Buyers outside Africa can pay the deposit
            online by card on Stripe when they order; the balance follows your agreed schedule.
          </AccordionItem>
          <AccordionItem value="early" trigger="Can I pay it off early?">
            Yes. Early settlement is available; contact our team and we will confirm the outstanding balance. No penalty applies
            for early completion.
          </AccordionItem>
        </Accordion>
      </section>
    </>
  );
}