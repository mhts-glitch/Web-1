import type { MetadataRoute } from "next";
import { CATALOG } from "@/lib/data/catalog";
import { absoluteUrl } from "@/lib/utils";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticRoutes = [
    "",
    "/shop",
    "/iphone",
    "/samsung",
    "/compare",
    "/trade-in",
    "/installments",
    "/shipping",
    "/trust",
    "/reviews",
    "/faq",
    "/track",
    "/privacy",
    "/terms",
    "/refunds"
  ].map((path) => ({
    url: absoluteUrl(path),
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : 0.7
  }));

  const productRoutes = CATALOG.map((product) => ({
    url: absoluteUrl(`/product/${product.slug}`),
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.9
  }));

  return [...staticRoutes, ...productRoutes];
}