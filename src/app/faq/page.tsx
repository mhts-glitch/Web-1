import type { Metadata } from "next";
import { PageHero } from "@/components/layout/page-hero";
import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { COMPANY } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description:
    "Answers on ordering, payment, delivery, trade-ins, installments, warranty and device authenticity from MAHANDI TECH SUPPLIERS, Mombasa."
};

const GROUPS = [
  {
    title: "Ordering",
    items: [
      {
        q: "How do I place an order?",
        a: "Choose your exact device configuration, add it to your bag, and reserve the order. You will receive an MTS reference instantly. Outside Africa you can then pay online; everywhere else you confirm payment and delivery with our team on WhatsApp or by phone."
      },
      {
        q: "Can I pay by card on the website?",
        a: "Yes, if you are outside Africa. You pay on Stripe's secure page by card, Apple Pay, Google Pay or a local method for your country, and we never see your card details. In our African markets our team gives you the right mobile money or bank details for your country."
      },
      {
        q: "Can I change my order after reserving it?",
        a: "Yes, as long as it has not been dispatched. Message our team with your reference and we will adjust the configuration, payment method, or delivery details."
      }
    ]
  },
  {
    title: "Payment",
    items: [
      {
        q: "Which payment methods do you accept?",
        a: "Kenya: M-Pesa, Mombasa shop pickup, bank transfer. Uganda, Rwanda, Zambia: MTN Mobile Money and Airtel Money. Tanzania: Tigo Pesa and Vodacom M-Pesa. Zimbabwe and Malawi: Mukuru or Western Union. Outside Africa: online by card, Apple Pay, Google Pay and local methods through Stripe, or Western Union."
      },
      {
        q: "How do I verify payment details?",
        a: `Always confirm the recipient name with our team on ${COMPANY.phoneDisplay} before sending money. We will never message you from a different number asking for a PIN, OTP, or a change of account.`
      }
    ]
  },
  {
    title: "Delivery & currency",
    items: [
      {
        q: "How is my price calculated?",
        a: "Catalog prices are set in USD. The site converts them at the latest available market rate for your country. The exact local total is confirmed in writing at checkout and never changes after you pay."
      },
      {
        q: "How fast is delivery?",
        a: "Within 24 hours to Kenya, Uganda, Rwanda, Tanzania, Zambia, Zimbabwe and Malawi — same-day in Mombasa for orders confirmed before 15:00 EAT. Every parcel carries a DHL or FedEx tracking number."
      },
      {
        q: "Do you deliver outside those countries?",
        a: "Yes — worldwide, by DHL Express or FedEx. Orders outside our seven regional markets typically arrive in 2–5 business days."
      },
      {
        q: "Will I have to pay import duty?",
        a: "No. We pay import duty and clearance on every order. If anyone asks you for a duty payment, contact us before paying."
      }
    ]
  },
  {
    title: "Devices & after-sales",
    items: [
      {
        q: "Are the devices genuine?",
        a: "Every device is IMEI-verified and inspected. Brand-new devices are sealed; certified pre-owned devices come with a written condition report covering battery health, display, and housing."
      },
      {
        q: "What warranty do I get?",
        a: "12 months on brand-new devices and 6 months on certified pre-owned, documented in a warranty certificate attached to your invoice."
      },
      {
        q: "Can I get a refund?",
        a: "Yes. Ask within 3 days after you receive your order, by WhatsApp, phone or email, with your MTS reference. You pay the courier to send the device back, and the money goes back the way you paid. The refund policy page has the full steps."
      },
      {
        q: "How does trade-in work?",
        a: "Use the trade-in calculator for an indicative range, then send the request to our team. After inspection in Mombasa or by video, we confirm the final value and apply it against your new device."
      }
    ]
  }
];

export default function FAQPage() {
  return (
    <div className="pt-[68px]">
      <PageHero
        eyebrow="Help centre"
        title="Everything you need to know."
        description="Ordering, payment, delivery, trade-ins, and warranty — answered plainly. Anything else, our team replies on WhatsApp within 24 hours."
      />
      <section className="container-luxury max-w-3xl py-10">
        <Accordion type="multiple" className="space-y-8">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <h2 className="display mb-2 text-[20px]">{group.title}</h2>
              {group.items.map((item) => (
                <AccordionItem key={item.q} value={item.q} trigger={item.q}>
                  {item.a}
                </AccordionItem>
              ))}
            </div>
          ))}
        </Accordion>

        <div className="surface mt-12 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-[14px] text-ivory">Still have a question?</p>
            <p className="mt-1 text-[12px] text-ivory/40">Our Mombasa team replies personally, Monday to Saturday.</p>
          </div>
          <div className="flex gap-2.5">
            <a href={COMPANY.whatsappBase} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#1fa855] px-4 py-2 text-[12.5px] text-white">
              WhatsApp us
            </a>
            <a href={COMPANY.callUrl} className="rounded-full border border-white/15 px-4 py-2 text-[12.5px] text-ivory/70">
              Call us
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}