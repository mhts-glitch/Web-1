import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATALOG, getProductBySlug, getRelatedProducts } from "@/lib/data/catalog";
import { ProductPageClient } from "@/components/product/product-page";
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

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const related = getRelatedProducts(product);

  return (
    <div className="pt-[68px]">
      <OfferStrip />
      <ProductPageClient product={product} related={related} />
    </div>
  );
}
