"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight, Check } from "lucide-react";
import type { CatalogProduct } from "@/lib/types";
import { ProductGallery } from "./product-gallery";
import { ProductPurchasePanel } from "./product-purchase-panel";
import type { BuyNowAccess } from "./buy-now";
import { ProductCard } from "./product-card";
import { AlertForm } from "./alert-form";
import { ProductViewTracker } from "@/components/analytics/product-view-tracker";
import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { COMPANY, FALLBACK_RATES, LOGISTICS } from "@/lib/constants";
import { formatUsdCents } from "@/lib/currency";

export function ProductPageClient({
  product,
  related,
  buyNow
}: {
  product: CatalogProduct;
  related: CatalogProduct[];
  buyNow?: BuyNowAccess;
}) {
  const [selectedColor, setSelectedColor] = useState(product.colors[0]?.name ?? "");
  // A finish picked on a product card arrives as ?color=…
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("color");
    if (requested && product.colors.some((entry) => entry.name === requested)) setSelectedColor(requested);
  }, [product.colors]);
  const lowest = Math.min(...product.variants.map((variant) => variant.priceUsdCents));
  const specRows: Array<[string, string]> = [
    ["Display", product.specs.display],
    ["Display resolution", product.specs.displayResolution],
    ["Chipset", product.specs.chip],
    ["RAM", product.specs.ram ?? "—"],
    ["Main camera", product.specs.camera],
    ["Front camera", product.specs.frontCamera],
    ["Video", product.specs.video],
    ["Battery", product.specs.battery],
    ["Charging", product.specs.charging],
    ["Connectivity", product.specs.connectivity],
    ["SIM", product.specs.sim],
    ["Water resistance", product.specs.waterResistance],
    ["Dimensions", product.specs.dimensions],
    ["Weight", product.specs.weight],
    ["Biometrics", product.specs.biometrics],
    ["Operating system", product.specs.os]
  ];

  return (
    <div>
      <ProductViewTracker slug={product.slug} name={product.name} valueUsdCents={lowest} />
      <nav aria-label="Breadcrumb" className="container-luxury flex items-center gap-1.5 text-[11.5px] text-ivory/35 mt-[68px] mb-6">
        <Link href="/">Home</Link>
        <ChevronRight className="size-3" />
        <Link href="/shop">Shop</Link>
        <ChevronRight className="size-3" />
        <Link href={product.brand === "Apple" ? "/iphone" : "/samsung"}>
          {product.brand}
        </Link>
        <ChevronRight className="size-3" />
        <span className="text-ivory/60">{product.name}</span>
      </nav>

      <section className="container-luxury grid gap-10 py-8 lg:grid-cols-2 lg:gap-16 lg:py-12">
        <ProductGallery product={product} color={selectedColor} onColorChange={setSelectedColor} />
        <div>
          <ProductPurchasePanel product={product} color={selectedColor} onColorChange={setSelectedColor} buyNow={buyNow} />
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
                  MAHANDI warranty; certified pre-owned carry 6 months. You can ask for a refund within 3 days of
                  delivery.
                </AccordionItem>
                <AccordionItem value="delivery" trigger="Delivery across East & Southern Africa">
                  Same-day delivery across Mombasa for confirmed orders before {LOGISTICS.dispatchCutoff}, and{" "}
                  {LOGISTICS.regionalWindowLabel} to every city in Kenya, Uganda, Rwanda, Tanzania, Zambia, Zimbabwe and Malawi.
                  Regional orders travel by {LOGISTICS.courierLabel}. Rest-of-world orders typically
                  arrive in {LOGISTICS.restOfWorldEta}. Every shipment carries a courier tracking number,{` `}matched to your MTS
                  reference. Delivery is free on every order while the current offer runs, we pay import duty, and each device ships with a tempered
                  glass screen protector and a protective back cover at no charge.
                </AccordionItem>
                <AccordionItem value="payment" trigger="How payment works">
                  <p>
                    Reserve your order to get an MTS-... reference. Outside Africa you can pay online straight away by card, Apple Pay,
                    Google Pay or a local method. In our African markets you confirm on WhatsApp or by phone, and you
                    receive verified payment instructions from our team — M-Pesa, mobile money, bank transfer, Mukuru or Western Union
                    depending on your country.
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
