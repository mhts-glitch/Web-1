"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Minus } from "lucide-react";
import type { CatalogProduct } from "@/lib/types";
import { useRegion } from "@/store/region";
import { getStartingPrice } from "@/lib/data/catalog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePromotions } from "@/store/promotions";
import { CompareSlider } from "./compare-slider";

const SPEC_KEYS: Array<{ key: keyof CatalogProduct["specs"]; label: string }> = [
  { key: "display", label: "Display" },
  { key: "chip", label: "Chipset" },
  { key: "camera", label: "Camera" },
  { key: "battery", label: "Battery" },
  { key: "connectivity", label: "Connectivity" },
  { key: "sim", label: "SIM" },
  { key: "os", label: "Operating system" }
];

export function CompareTool({
  products,
  initialSlug
}: {
  products: CatalogProduct[];
  initialSlug?: string;
}) {
  const { price } = useRegion();
  const { priceFor } = usePromotions();
  const initial = products.find((product) => product.slug === initialSlug) ?? products[0]!;
  const [leftSlug, setLeftSlug] = useState(initial.slug);
  const [rightSlug, setRightSlug] = useState(
    products.find((product) => product.brand !== initial.brand)?.slug ?? products[1]?.slug ?? initial.slug
  );

  const left = useMemo(() => products.find((product) => product.slug === leftSlug) ?? products[0]!, [products, leftSlug]);
  const right = useMemo(() => products.find((product) => product.slug === rightSlug) ?? products[1]!, [products, rightSlug]);

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { value: leftSlug, set: setLeftSlug, product: left },
          { value: rightSlug, set: setRightSlug, product: right }
        ].map((side, index) => (
          <div key={index} className="surface p-4">
            <label className="text-[10px] uppercase tracking-[0.18em] text-ivory/35" htmlFor={`compare-${index}`}>
              {index === 0 ? "Device A" : "Device B"}
            </label>
            <select
              id={`compare-${index}`}
              value={side.value}
              onChange={(event) => side.set(event.target.value)}
              className="mt-2 w-full rounded-xl border border-white/12 bg-graphite px-3 py-2.5 text-[13px] text-ivory focus:border-champagne/50 focus:outline-none"
            >
              {products
                .filter((product) => (index === 0 ? product.slug !== rightSlug : product.slug !== leftSlug))
                .map((product) => (
                  <option key={product.slug} value={product.slug}>
                    {product.name}
                  </option>
                ))}
            </select>
            <div className="relative mt-4 aspect-[4/3] overflow-hidden rounded-xl bg-white/[0.03]">
              <Image src={side.product.image} alt={side.product.name} fill sizes="(max-width: 640px) 100vw, 40vw" className="object-cover" />
            </div>
            <p className="mt-3 text-[15px] text-ivory">{side.product.name}</p>
            <p className="text-[12px] text-ivory/40">{side.product.shortDescription}</p>
            <p className="mt-2 text-[14px] text-champagne-light">
              From {price(priceFor(side.product, getStartingPrice(side.product)).finalUsdCents)}
              {priceFor(side.product, getStartingPrice(side.product)).promotion ? (
                <span className="ml-2 text-[12px] text-ivory/35 line-through">{price(getStartingPrice(side.product))}</span>
              ) : null}
            </p>
            <Button asChild size="sm" variant="outline" className="mt-3 w-full">
              <Link href={`/product/${side.product.slug}`}>
                View device <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        ))}
      </div>

      <CompareSlider left={left} right={right} />

      <div className="surface mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-[12.5px]">
          <caption className="sr-only">Specification comparison</caption>
          <thead>
            <tr className="border-b border-white/8 text-[10px] uppercase tracking-[0.14em] text-ivory/30">
              <th className="px-4 py-3 font-normal">Specification</th>
              <th className="px-4 py-3 font-normal text-ivory/60">{left.name}</th>
              <th className="px-4 py-3 font-normal text-ivory/60">{right.name}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {SPEC_KEYS.map((spec) => {
              const leftValue = left.specs[spec.key];
              const rightValue = right.specs[spec.key];
              const different = leftValue !== rightValue;
              return (
                <tr key={spec.key}>
                  <td className="px-4 py-3 text-ivory/35">{spec.label}</td>
                  <td className={cn("px-4 py-3", different ? "text-ivory/85" : "text-ivory/50")}>{leftValue}</td>
                  <td className={cn("px-4 py-3", different ? "text-ivory/85" : "text-ivory/50")}>{rightValue}</td>
                </tr>
              );
            })}
            <tr>
              <td className="px-4 py-3 text-ivory/35">Highlights</td>
              <td className="px-4 py-3">
                <ul className="space-y-1">
                  {left.highlights.map((highlight) => (
                    <li key={highlight} className="flex items-center gap-1.5 text-ivory/70">
                      <Check className="size-3 text-champagne" /> {highlight}
                    </li>
                  ))}
                </ul>
              </td>
              <td className="px-4 py-3">
                <ul className="space-y-1">
                  {right.highlights.map((highlight) => (
                    <li key={highlight} className="flex items-center gap-1.5 text-ivory/70">
                      <Check className="size-3 text-champagne" /> {highlight}
                    </li>
                  ))}
                </ul>
              </td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-ivory/35">Starting price</td>
              <td className="px-4 py-3 text-champagne-light">{price(getStartingPrice(left))}</td>
              <td className="px-4 py-3 text-champagne-light">{price(getStartingPrice(right))}</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-ivory/35">Installments</td>
              {[left, right].map((product) => (
                <td key={product.slug} className="px-4 py-3">
                  <Link href={`/installments?device=${product.slug}`} className="inline-flex items-center gap-1 text-[12px] text-champagne hover:text-champagne-light">
                    Calculate plan <ArrowRight className="size-3" />
                  </Link>
                </td>
              ))}
            </tr>
            <tr>
              <td className="px-4 py-3 text-ivory/35">Trade-in credit</td>
              {[left, right].map((product) => (
                <td key={product.slug} className="px-4 py-3">
                  <Link href={`/trade-in?target=${product.slug}`} className="inline-flex items-center gap-1 text-[12px] text-champagne hover:text-champagne-light">
                    Apply trade-in <Minus className="size-3" />
                  </Link>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}