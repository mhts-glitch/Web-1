import type { Metadata } from "next";
import { CatalogBrowser } from "@/components/product/catalog-browser";
import { PageHero } from "@/components/layout/page-hero";
import { OfferStrip } from "@/components/marketing/offer-strip";
import { CATALOG } from "@/lib/data/catalog";
import type { Brand } from "@/lib/types";

export const metadata: Metadata = {
  title: "The collection — iPhone & Samsung",
  description:
    "Every iPhone and Samsung Galaxy device stocked by MAHANDI TECH SUPPLIERS in Mombasa, with regional pricing, trade-in, and installment options."
};

export default async function ShopPage({
  searchParams
}: {
  searchParams: Promise<{ brand?: string; q?: string; offer?: string }>;
}) {
  const { brand, q, offer } = await searchParams;
  const initialBrand: Brand | "All" = brand === "Apple" || brand === "Samsung" ? brand : "All";

  return (
    <>
      <div className="pt-[68px]">
        <PageHero
          eyebrow="The collection"
          title="Flagships, verified and delivered."
          description="Every device below is inspected in Mombasa, IMEI-verified, and priced transparently in your currency. Choose exact storage, finish, and condition."
        />
        <OfferStrip />
      </div>
      <section className="container-luxury py-10">
        <CatalogBrowser products={CATALOG} initialBrand={initialBrand} initialQuery={q ?? ""} initialOffer={offer === "1"} />
      </section>
    </>
  );
}