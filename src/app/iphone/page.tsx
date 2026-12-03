import type { Metadata } from "next";
import Image from "next/image";
import { CatalogBrowser } from "@/components/product/catalog-browser";
import { MaskedMedia, Reveal } from "@/components/motion/reveal";
import { CATALOG } from "@/lib/data/catalog";
import { COUNTRIES } from "@/lib/constants";
import { StatBlock } from "@/components/ui/section";

const APPLE_NAMES = CATALOG.filter((product) => product.brand === "Apple")
  .map((product) => product.name)
  .slice(0, 6)
  .join(", ");

export const metadata: Metadata = {
  title: "iPhone in Kenya, Uganda & East Africa",
  description: `Buy ${APPLE_NAMES} from MAHANDI TECH SUPPLIERS with regional delivery, trade-in, and installments.`
};

export default function IPhonePage() {
  const apple = CATALOG.filter((product) => product.brand === "Apple");
  const hero = apple[0];

  return (
    <div className="pt-[68px]">
      <section className="relative overflow-hidden border-b border-white/8">
        <div className="pointer-events-none absolute right-0 top-0 size-[560px] rounded-full bg-champagne/[0.07] blur-[150px]" />
        <div className="container-luxury grid items-center gap-10 py-14 lg:grid-cols-2 lg:py-20">
          <div>
            <p className="eyebrow">Apple · iPhone</p>
            <h1 className="display mt-5 text-balance text-[clamp(2.6rem,6.4vw,5rem)]">
              The iPhone you want,
              <br />
              <span className="gold-text">exactly as specified.</span>
            </h1>
            <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-ivory/55">
              Titanium Pro flagships through to the compact SE — every model available brand-new or certified pre-owned, with
              verified battery health and a written condition report.
            </p>
            <div className="mt-10 grid grid-cols-3 gap-6">
              <StatBlock value={String(apple.length)} label="Models" />
              <StatBlock value="12 mo" label="Warranty" />
              <StatBlock value={String(COUNTRIES.filter((c) => c.code !== "US").length)} label="Regional markets" hint="Plus worldwide" />
            </div>
          </div>
          <MaskedMedia>
            <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] border border-white/8">
              <Image
                src={hero?.image ?? "/images/hero-duo.webp"}
                alt={hero ? `${hero.name} studio shot` : "Apple iPhone lineup"}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/60 to-transparent" />
            </div>
          </MaskedMedia>
        </div>
      </section>

      <section className="container-luxury py-10">
        <Reveal>
          <CatalogBrowser products={apple} initialBrand="Apple" />
        </Reveal>
      </section>
    </div>
  );
}