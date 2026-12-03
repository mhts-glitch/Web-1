import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, ChevronRight } from "lucide-react";
import { CATALOG, getProductBySlug, getRelatedProducts } from "@/lib/data/catalog";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductPurchasePanel } from "@/components/product/product-purchase-panel";
import { ProductCard } from "@/components/product/product-card";
import { AlertForm } from "@/components/product/alert-form";
import { ProductViewTracker } from "@/components/analytics/product-view-tracker";
import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { COMPANY, LOGISTICS } from "@/lib/constants";
import { OfferStrip } from "@/components/marketing/offer-strip";
import { formatUsdCents } from "@/lib/currency";
import { FALLBACK_RATES } from "@/lib/constants";

export function generateStaticParams() {
  return CATALOG.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) return { title: "Device not found" };
  return {
    title: `${product.name} — ${product.brand} in Kenya`,
    description: `${product.shortDescription} Available at MAHANDI TECH SUPPLIERS, Mombasa. Trade-in and installments accepted.`,
    openGraph: {
      title: `${product.name} · MAHANDI TECH SUPPLIERS`,
      description: product.shortDescription,
      images: [{ url: product.image }]
    }
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const related = getRelatedProducts(product);
  const lowest = Math.min(...product.variants.map((variant) => variant.priceUsdCents));
  const specRows: Array<[string, string]> = [
    ["Display", product.specs.display],
    ["Chipset", product.specs.chip],
    ["Camera", product.specs.camera],
    ["Battery", product.specs.battery],
    ["Connectivity", product.specs.connectivity],
    ["SIM", product.specs.sim],
    ["Operating system", product.specs.os]
  ];

  return (
    <div className="pt-[68px]">
      <OfferStrip />
      <ProductViewTracker slug={product.slug} name={product.name} valueUsdCents={lowest} />
      <div className="container-luxury pt-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[11.5px] text-ivory/35">
          <Link href="/" className="hover:text-ivory/70">Home</Link>
          <ChevronRight className="size-3" />
          <Link href="/shop" className="hover:text-ivory/70">Shop</Link>
          <ChevronRight className="size-3" />
          <Link href={product.brand === "Apple" ? "/iphone" : "/samsung"} className="hover:text-ivory/70">
            {product.brand}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-ivory/60">{product.name}</span>
        </nav>
      </div>

      <section className="container-luxury grid gap-10 py-8 lg:grid-cols-2 lg:gap-16 lg:py-12">
        <ProductGallery product={product} />
        <div>
          <ProductPurchasePanel product={product} />
          <div className="mt-6">
            <AlertForm productId={product.id} productName={product.name} />
          </div>
        </div>
      </section>

      <section className="container-luxury border-t border-white/8 py-14">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="eyebrow">The details</p>
            <h2 className="display mt-4 text-balance text-[clamp(1.8rem,3.4vw,2.6rem)]">
              Engineered to be held, not just owned.
            </h2>
            <p className="mt-5 max-w-md text-[14px] leading-relaxed text-ivory/55">{product.description}</p>

            <ul className="mt-7 space-y-2.5">
              {product.highlights.map((highlight) => (
                <li key={highlight} className="flex items-center gap-2.5 text-[13.5px] text-ivory/65">
                  <Check className="size-3.5 text-champagne" /> {highlight}
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="outline">
                <Link href={`/compare?device=${product.slug}`}>
                  Compare this device <ArrowRight className="size-3.5" />
                </Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href={`/trade-in?target=${product.slug}`}>Trade in for this</Link>
              </Button>
            </div>
          </div>

          <div>
            <div className="surface overflow-hidden">
              <table className="w-full text-left text-[13px]">
                <caption className="sr-only">Technical specifications for {product.name}</caption>
                <tbody>
                  {specRows.map(([label, value], index) => (
                    <tr key={label} className={index % 2 === 0 ? "bg-white/[0.02]" : undefined}>
                      <th scope="row" className="w-[34%] px-5 py-3.5 font-normal text-ivory/40">{label}</th>
                      <td className="px-5 py-3.5 text-ivory/75">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5">
              <Accordion type="single" collapsible defaultValue="warranty">
                <AccordionItem value="warranty" trigger="Warranty, verification & returns">
                  18-point inspection, IMEI verification, and a written warranty certificate. Brand-new devices carry a 12-month
                  MAHANDI warranty; certified pre-owned carry 6 months. Report any issue within 48 hours of delivery and our team
                  will guide the resolution — including replacement where applicable.
                </AccordionItem>
                <AccordionItem value="delivery" trigger="Delivery across East & Southern Africa">
                  Same-day delivery across Mombasa for confirmed orders before {LOGISTICS.dispatchCutoff}, and{" "}
                  {LOGISTICS.regionalWindowLabel} to every city in Kenya, Uganda, Rwanda, Tanzania, Zambia, Zimbabwe and Malawi.
                  Regional orders travel by {LOGISTICS.courierLabel}. Rest-of-world orders are quoted individually and typically
                  arrive in {LOGISTICS.restOfWorldEta}. Every shipment carries a courier tracking number,{` `}matched to your MTS
                  reference. Delivery is free on every order while the current offer runs, and each device ships with a tempered
                  glass screen protector and a protective back cover at no charge.
                </AccordionItem>
                <AccordionItem value="payment" trigger="How payment works">
                  <p>
                    We operate assisted checkout only. Submit your order to generate an MTS-... reference, then confirm on WhatsApp
                    or by phone. You will receive verified payment instructions from our team — M-Pesa, mobile money, bank transfer,
                    Mukuru or Western Union depending on your country.
                  </p>
                  <p className="mt-2 text-amber-200/70">
                    Never send money to an unverified account. Always confirm the recipient name with a call to {COMPANY.phoneDisplay}.
                  </p>
                </AccordionItem>
                <AccordionItem value="pricing" trigger="Pricing & currency">
                  Catalog prices are set in USD and converted to your local currency at the latest available rate. The indicative
                  conversion displayed is {formatUsdCents(lowest, "USD", FALLBACK_RATES, 0, { showCode: true })} equivalent; the
                  exact local amount is reconfirmed in writing before payment.
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </div>
      </section>

      {related.length > 0 ? (
        <section className="container-luxury border-t border-white/8 py-14">
          <div className="flex items-end justify-between">
            <div>
              <p className="eyebrow">Continue exploring</p>
              <h2 className="display mt-3 text-[clamp(1.6rem,3vw,2.3rem)]">More {product.brand}</h2>
            </div>
            <Link href={product.brand === "Apple" ? "/iphone" : "/samsung"} className="text-[12.5px] text-champagne hover:text-champagne-light">
              View all
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
            {related.map((item, index) => (
              <ProductCard key={item.id} product={item} index={index} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}