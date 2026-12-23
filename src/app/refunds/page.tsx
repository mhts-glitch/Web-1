import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY } from "@/lib/constants";
import { REFUND_WINDOW_DAYS } from "@/lib/stripe/core";

export const metadata: Metadata = {
  title: "Refund policy",
  description: `Ask for a refund within ${REFUND_WINDOW_DAYS} days of receiving your device. How to ask, what to send back, and when your money arrives.`
};

const SECTIONS = [
  {
    title: `You have ${REFUND_WINDOW_DAYS} days`,
    body: `Ask for a refund within ${REFUND_WINDOW_DAYS} days after you receive your order. The ${REFUND_WINDOW_DAYS} days start when the courier records the delivery. We count the day you contact us, so the device can still be on its way back when they end.`
  },
  {
    title: "How to ask",
    body: `Message us on WhatsApp or call ${COMPANY.phoneDisplay}, or email ${COMPANY.email}. Give your MTS order reference and tell us what is wrong. If the device is faulty or damaged, a photo or short video helps us answer faster.`
  },
  {
    title: "What to send back",
    body: "Send back the device with everything that came in the box, in the condition you received it. Sign out of iCloud, Google or Samsung first and remove any screen lock, because we cannot accept a locked device. Our team gives you the return address and courier before you send anything."
  },
  {
    title: "Who pays for the return",
    body: "You pay the courier to send the device back to us. We refund the price of your order, not the cost of returning it."
  },
  {
    title: "When you get your money",
    body: "Once we have checked the returned device, we refund the way you paid. Online payments go back to the same card or payment account through Stripe, and banks usually show the money within 5 to 10 business days. We cannot refund to a different card or person."
  },
  {
    title: "Before we send your order",
    body: "You can cancel any order that has not left us yet and get all your money back. Message us with your order reference."
  },
  {
    title: "Import duty",
    body: "We pay import duty and clearance on every order, so there is no duty for you to claim back."
  },
  {
    title: "After the refund window",
    body: "A fault that shows up later is covered by your written warranty: 12 months on brand-new devices and 6 months on certified pre-owned."
  },
  {
    title: "Your legal rights",
    body: "Some countries give buyers more time or stronger rights than this policy. Where the law in your country gives you more, the law applies."
  }
];

export default function RefundsPage() {
  return (
    <div className="pt-[68px]">
      <div className="container-luxury max-w-3xl py-14">
        <p className="eyebrow">Legal</p>
        <h1 className="display mt-4 text-[clamp(2rem,4.4vw,3rem)]">Refund policy</h1>
        <p className="mt-3 text-[12px] text-ivory/35">Last updated 22 December 2026</p>

        <div className="mt-8 space-y-7 text-[13.5px] leading-relaxed text-ivory/55">
          {SECTIONS.map((section) => (
            <section key={section.title}>
              <h2 className="text-[15px] font-medium text-ivory">{section.title}</h2>
              <p className="mt-2">{section.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <a
            href={`${COMPANY.whatsappBase}?text=${encodeURIComponent("Hello, I would like a refund for order MTS-ORD-")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-[#1fa855] px-5 py-2.5 text-[13px] text-white"
          >
            Ask for a refund
          </a>
          <Link href="/track" className="rounded-full border border-white/15 px-5 py-2.5 text-[13px] text-ivory/70 hover:text-ivory">
            Find my order
          </Link>
        </div>
      </div>
    </div>
  );
}
