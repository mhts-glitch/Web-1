import type { Metadata } from "next";
import { COMPANY } from "@/lib/constants";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <div className="pt-[68px]">
      <div className="container-luxury max-w-3xl py-14">
        <p className="eyebrow">Legal</p>
        <h1 className="display mt-4 text-[clamp(2rem,4.4vw,3rem)]">Privacy policy</h1>
        <p className="mt-3 text-[12px] text-ivory/35">Last updated 2 December 2026</p>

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
              body: "We use Vercel's edge geolocation header and a preference cookie to display relevant currency and payment methods. You can override it at any time with the currency selector. We do not call third-party IP lookup services in the request path."
            },
            {
              title: "Analytics",
              body: "We record page views, product views, and checkout events against a randomly generated session identifier stored in session storage. We do not sell data or use advertising trackers."
            },
            {
              title: "Payment data",
              body: "We never collect or store card numbers, mobile-money PINs, or one-time passwords. Payment happens between you and a verified recipient through your chosen provider."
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