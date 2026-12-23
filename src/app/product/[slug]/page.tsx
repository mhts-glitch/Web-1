import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATALOG, getProductBySlug, getRelatedProducts } from "@/lib/data/catalog";
import { ProductPageClient } from "@/components/product/product-page";
import type { BuyNowAccess } from "@/components/product/buy-now";
import { getSessionUser, isAllowedAdmin } from "@/lib/auth";
import { countryName } from "@/lib/geo";
import { getServerRegion } from "@/lib/region";
import { getPaymentOptions } from "@/lib/repository/payments";
import { isStripeLiveOn } from "@/lib/repository/stripe-admin";
import { OfferStrip } from "@/components/marketing/offer-strip";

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

/** Whether this visitor may pay on Stripe from the product page, and what an admin should be told. */
async function buyNowAccess(): Promise<BuyNowAccess> {
  const user = await getSessionUser();
  const region = await getServerRegion({ profileCountry: user?.countryCode });
  const [options, liveOn] = await Promise.all([
    getPaymentOptions({ user, ipCountry: region.ipCountry, ipContinent: region.ipContinent, currency: "USD" }),
    isAllowedAdmin(user) ? isStripeLiveOn() : null
  ]);
  return {
    card: options.card,
    test: options.test,
    detectedCountry: region.abroad ? countryName(region.ipCountry) : null,
    user: user ? { fullName: user.fullName, email: user.email, phone: user.phone ?? null } : null,
    admin: liveOn === null ? null : { liveOn }
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const related = getRelatedProducts(product);
  const buyNow = await buyNowAccess();

  return (
    <div className="pt-[68px]">
      <OfferStrip />
      <ProductPageClient product={product} related={related} buyNow={buyNow} />
    </div>
  );
}
