import type { Metadata } from "next";
import { BadgeCheck, FileCheck2, Fingerprint, PackageCheck, ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { listPublishedReviews } from "@/lib/repository/engagement";
import { ReviewSlider } from "@/components/reviews/review-slider";
import { COMPANY } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Trust centre — authenticity, warranty & reviews",
  description:
    "How MAHANDI TECH SUPPLIERS verifies every device: IMEI checks, 18-point inspection, written warranty certificates, delivery proof, and client reviews."
};

const PILLARS = [
  {
    icon: Fingerprint,
    title: "IMEI verification",
    copy: "Every device's IMEI is checked against GSMA and local registry records before it is listed, and printed on your invoice and warranty certificate."
  },
  {
    icon: ShieldCheck,
    title: "18-point inspection",
    copy: "Display, touch, battery health, cameras, speakers, charging, biometrics, and housing are inspected and recorded for each unit."
  },
  {
    icon: FileCheck2,
    title: "Written warranty certificate",
    copy: "Brand-new devices carry 12 months; certified pre-owned carry 6. The certificate names the device, SKU, IMEI, and coverage terms."
  },
  {
    icon: PackageCheck,
    title: "Delivery proof",
    copy: "Every dispatch has a tracking record and a handover confirmation — photo, signature, or OTP — matched to your order reference."
  }
];

export default async function TrustPage() {
  const reviews = await listPublishedReviews();
  return (
    <div className="pt-[68px]">
      <PageHero
        eyebrow="Trust centre"
        title="Verified, documented, and accountable."
        description="Buying a premium device across borders should not require faith. Here is exactly how we verify what we sell, and what you receive in writing."
      />

      <section className="container-luxury py-12">
        <div className="grid gap-4 sm:grid-cols-2">
          {PILLARS.map((pillar, index) => (
            <Reveal key={pillar.title} delay={index * 0.06} className="surface p-6">
              <pillar.icon className="size-5 text-champagne" />
              <h2 className="mt-4 text-[15px] font-medium text-ivory">{pillar.title}</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-ivory/50">{pillar.copy}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container-luxury pb-12">
        <div className="surface p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <BadgeCheck className="size-4 text-emerald-300" />
            <h2 className="text-[15px] font-medium text-ivory">What arrives with your device</h2>
          </div>
          <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              "Branded pro-forma invoice with your MTS reference",
              "Warranty certificate with IMEI and coverage terms",
              "Condition report (certified pre-owned orders)",
              "Delivery handover record"
            ].map((item, index) => (
              <li key={item} className="rounded-xl border border-white/8 bg-white/[0.02] p-4">
                <span className="font-mono text-[10px] text-champagne/70">0{index + 1}</span>
                <p className="mt-2 text-[12.5px] leading-relaxed text-ivory/60">{item}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-luxury pb-12">
        <h2 className="display text-[clamp(1.6rem,3vw,2.3rem)]">Client reviews</h2>
        <p className="mt-2 text-[13px] text-ivory/40">
          Written by customers. A review marked Verified matches an order we delivered.
        </p>
        <div className="mt-6">
          <ReviewSlider reviews={reviews} perView={3} />
        </div>
      </section>

      <section className="container-luxury pb-20">
        <div className="surface flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[15px] font-medium text-ivory">Verify a device before you pay</h2>
            <p className="mt-1 max-w-lg text-[12.5px] leading-relaxed text-ivory/45">
              Send us the order reference and we will share the IMEI record, condition report, and payment recipient details for
              independent confirmation.
            </p>
          </div>
          <div className="flex gap-2.5">
            <Button asChild variant="whatsapp">
              <a href={COMPANY.whatsappBase} target="_blank" rel="noopener noreferrer">Request verification</a>
            </Button>
            <Button asChild variant="outline">
              <Link href="/shipping">Shipping & costs</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}