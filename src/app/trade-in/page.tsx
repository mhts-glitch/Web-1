import type { Metadata } from "next";
import { PageHero } from "@/components/layout/page-hero";
import { TradeInWizard } from "@/components/tools/trade-in-wizard";
import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { getProductBySlug } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Trade in your iPhone or Samsung",
  description:
    "Get an indicative credit range for your iPhone or Samsung in seconds. MAHANDI TECH SUPPLIERS inspects, verifies, and applies trade-in credit against your new device in Mombasa and across the region."
};

export default async function TradeInPage({
  searchParams
}: {
  searchParams: Promise<{ target?: string }>;
}) {
  const { target } = await searchParams;
  const product = target ? getProductBySlug(target) : undefined;

  return (
    <>
      <div className="pt-[68px]">
        <PageHero
          eyebrow="Trade-in programme"
          title="Your current device, properly valued."
          description={
            product
              ? `Put your current phone towards the ${product.name}. Answer a few questions for an instant indicative range — our team confirms the final value after inspection.`
              : "Answer a few questions for an instant indicative range. Every valuation is verified in person or by video before we commit to a number."
          }
        />
      </div>
      <section className="container-luxury py-10">
        <TradeInWizard initialTarget={target} />
      </section>
      <section className="container-luxury max-w-3xl pb-16">
        <Accordion type="single" collapsible>
          <AccordionItem value="how" trigger="How the trade-in valuation works">
            The estimate is built from verified market resale bands for your model and storage, then adjusted for battery health
            and cosmetic condition. After submission, our team books a physical inspection in Mombasa or a short video inspection,
            confirms the final figure, and applies it against your new device. Nothing is deducted until you accept.
          </AccordionItem>
          <AccordionItem value="eligible" trigger="Which devices do you accept?">
            Current and recent iPhone models from iPhone 11 onwards, and Samsung Galaxy S-series, Z-series, and A-series devices.
            Devices with a replaced screen, water damage, or activation lock cannot be accepted until the issue is resolved.
          </AccordionItem>
          <AccordionItem value="data" trigger="What happens to my data?">
            Back up and erase your device before handing it over. Our team can guide you through iCloud or Smart Switch transfer.
            We perform a factory reset and reset activation locks on receipt.
          </AccordionItem>
          <AccordionItem value="region" trigger="Can I trade in from another country?">
            Trade-ins are completed in Mombasa or by video inspection for regional clients. Cross-border trade-ins require the
            device to reach us before credit is applied to a shipped order. Buyers outside Africa can pay the balance online by
            card on Stripe; the estimated credit is deducted at checkout and settled after inspection.
          </AccordionItem>
        </Accordion>
      </section>
    </>
  );
}