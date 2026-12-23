import type { Metadata } from "next";
import { COMPANY, LOGISTICS } from "@/lib/constants";

export const metadata: Metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <div className="pt-[68px]">
      <div className="container-luxury max-w-3xl py-14">
        <p className="eyebrow">Legal</p>
        <h1 className="display mt-4 text-[clamp(2rem,4.4vw,3rem)]">Terms of service</h1>
        <p className="mt-3 text-[12px] text-ivory/35">Last updated 22 December 2026</p>

        <div className="mt-8 space-y-7 text-[13.5px] leading-relaxed text-ivory/55">
          {[
            {
              title: "Reservations are not charges",
              body: "Submitting an order creates an order intent with an MTS reference and does not charge you. If you pay online, the sale is confirmed when Stripe confirms your payment. If you pay another way, it is confirmed when our team confirms availability, final local price, payment recipient, and delivery timeline in writing."
            },
            {
              title: "Pricing",
              body: "Catalog prices are set in USD and converted to your local currency using the latest available exchange rate. The converted figure is indicative. The final amount payable is the figure confirmed in writing before payment and will not change after payment without your consent."
            },
            {
              title: "Payment",
              body: "Buyers outside Africa can pay online through Stripe by card, digital wallet, or a local method available in their country. Prices are set in US dollars; if Stripe shows your own currency, the amount includes its conversion fee. Every other payment is made only to recipients confirmed by our team through the official contact channels published on this site. We accept no liability for transfers made to unverified accounts."
            },
            {
              title: "Import duty",
              body: "We pay import duty and customs clearance on every order. If a courier or customs office asks you for a duty payment, do not pay it; contact us first."
            },
            {
              title: "Refunds",
              body: "You can ask for a refund within 3 days after you receive your order, and you pay the courier to return the device. The refund policy on this site explains how, and forms part of these terms. It does not limit any stronger rights the law in your country gives you."
            },
            {
              title: "Devices and warranty",
              body: "Brand-new devices carry a 12-month MAHANDI warranty; certified pre-owned devices carry 6 months, subject to the written warranty certificate. Physical damage, liquid damage, and unauthorised repair are excluded. Manufacturer warranties, where applicable, are handled in accordance with the manufacturer's regional policy."
            },
            {
              title: "Trade-ins",
              body: "Indicative valuations are not offers. Final trade-in value is confirmed after inspection and may change based on battery health, cosmetic condition, functionality, or activation-lock status. Devices with activation locks or undisclosed faults may be refused or revalued."
            },
            {
              title: "Installments",
              body: "Installment plans are subject to approval, identity verification, and a signed written schedule. Late or missed payments may affect eligibility for future plans. Early settlement is permitted without penalty."
            },
            {
              title: "Delivery and risk",
              body: `Confirmed orders to Kenya, Uganda, Rwanda, Tanzania, Zambia, Zimbabwe and Malawi are delivered ${LOGISTICS.regionalWindowLabel} of confirmation, and same-day in Mombasa for orders confirmed before ${LOGISTICS.dispatchCutoff}. Rest-of-world orders travel by DHL Express or FedEx Courier Services and typically arrive in ${LOGISTICS.restOfWorldEta}. If an event outside our control prevents delivery inside the stated window, our team tells you the revised time in writing before you pay. Risk passes on confirmed handover with a recorded delivery confirmation.`
            },
            {
              title: "Trademarks",
              body: "Apple, iPhone, Samsung, and Galaxy are trademarks of their respective owners. MAHANDI TECH SUPPLIERS is an independent retailer and is not affiliated with or endorsed by Apple Inc. or Samsung Electronics Co., Ltd."
            },
            {
              title: "Governing law and contact",
              body: `These terms are governed by the laws of Kenya. ${COMPANY.name}, ${COMPANY.location}. WhatsApp and phone ${COMPANY.phoneDisplay}. Email ${COMPANY.email}.`
            }
          ].map((section) => (
            <section key={section.title}>
              <h2 className="text-[15px] font-medium text-ivory">{section.title}</h2>
              <p className="mt-2">{section.body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}