import type { Metadata } from "next";
import { COMPANY } from "@/lib/constants";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <div className="pt-[68px]">
      <div className="container-luxury max-w-3xl py-14">
        <p className="eyebrow">Legal</p>
        <h1 className="display mt-4 text-[clamp(2rem,4.4vw,3rem)]">Privacy policy</h1>
        <p className="mt-3 text-[12px] text-ivory/35">Last updated 22 December 2026</p>

        <div className="mt-8 space-y-7 text-[13.5px] leading-relaxed text-ivory/55">
          {[
            {
              title: "What we collect",
              body: "Contact details you submit (name, phone, email, city), the devices and configurations you reserve, trade-in and installment details, chat messages, and anonymous usage analytics. Account holders also store authentication credentials securely through our identity provider."
            },
            {
              title: "Why we collect it",
              body: "To respond to your inquiry, prepare your order intent, confirm price and delivery in your currency, arrange payment through a verified channel, verify reviews against real orders, and improve the storefront experience."
            },
            {
              title: "Country detection",
              body: "We use the country and continent that Vercel works out from your IP address, and a preference cookie, to show the right currency and payment methods. You can change the currency at any time. Online payment depends on where you are, and at that step we also check your device's time zone. We do not call third-party IP lookup services in the request path."
            },
            {
              title: "Analytics",
              body: "We record page views, product views, and checkout events against a randomly generated session identifier stored in session storage. We do not sell data or use advertising trackers."
            },
            {
              title: "Payment data",
              body: "We never collect or store card numbers, mobile-money PINs, or one-time passwords. Online payments are handled by Stripe, which receives your payment details, email and delivery address under its own privacy policy. Stripe tells us the result, the amount, the type of payment, the card's brand and country, and your delivery address, which we keep with your order."
            },
            {
              title: "Retention and deletion",
              body: `Order and financial records are retained as required for accounting and warranty purposes. To request access, correction, or deletion of your personal data, email ${COMPANY.email}.`
            },
            {
              title: "Contact",
              body: `${COMPANY.name}, ${COMPANY.location}. Phone and WhatsApp ${COMPANY.phoneDisplay}. Email ${COMPANY.email}.`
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