import type { Metadata } from "next";
import Image from "next/image";
import { CatalogBrowser } from "@/components/product/catalog-browser";
import { MaskedMedia } from "@/components/motion/reveal";
import { CATALOG } from "@/lib/data/catalog";
import { StatBlock } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Samsung Galaxy in Kenya, East & Southern Africa",
  description:
    "Buy Galaxy S25 Ultra, S24 Ultra, Z Fold6, Z Flip6, A55 and A-series devices from MAHANDI TECH SUPPLIERS with verified stock, trade-in and installments."
};

export default function SamsungPage() {
  const samsung = CATALOG.filter((product) => product.brand === "Samsung");

  return (
    <div className="pt-[68px]">
      <section className="relative overflow-hidden border-b border-white/8">
        <div className="pointer-events-none absolute left-0 top-0 size-[560px] rounded-full bg-sky-400/[0.06] blur-[150px]" />
        <div className="container-luxury grid items-center gap-10 py-14 lg:grid-cols-2 lg:py-20">
          <MaskedMedia className="order-2 lg:order-1">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] border border-white/8 bg-gradient-to-br from-white/[0.06] to-transparent">
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                <p className="text-[11px] uppercase tracking-[0.3em] text-ivory/30">Galaxy collection</p>
                <p className="display text-[clamp(2rem,4vw,3.2rem)] gold-text">S · Z · A</p>
                <p className="max-w-xs text-[12.5px] leading-relaxed text-ivory/40">
                  Ultra flagships, foldables, and the A-series — sourced for regional 5G and 4G networks.
                </p>
              </div>
              <Image
                src="/images/hero-duo.webp"
                alt=""
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="-z-10 object-cover opacity-20"
              />
            </div>
          </MaskedMedia>
          <div className="order-1 lg:order-2">
            <p className="eyebrow">Samsung · Galaxy</p>
            <h1 className="display mt-5 text-balance text-[clamp(2.6rem,6.4vw,5rem)]">
              Galaxy intelligence,
              <br />
              <span className="gold-text">delivered to your door.</span>
            </h1>
            <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-ivory/55">
              From the 200MP S25 Ultra to the pocketable Z Flip6 — genuine Samsung devices, network-verified, with S Pen and
              foldable support explained by a specialist before you buy.
            </p>
            <div className="mt-10 grid grid-cols-3 gap-6">
              <StatBlock value="7" label="Models" />
              <StatBlock value="5G" label="Network ready" />
              <StatBlock value="AI" label="Galaxy features" />
            </div>
          </div>
        </div>
      </section>

      <section className="container-luxury py-10">
        <CatalogBrowser products={samsung} initialBrand="Samsung" />
      </section>
    </div>
  );
}