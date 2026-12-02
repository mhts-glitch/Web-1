"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics-client";

export function ProductViewTracker({
  slug,
  name,
  valueUsdCents
}: {
  slug: string;
  name: string;
  valueUsdCents: number;
}) {
  useEffect(() => {
    track({ name: "product_view", productSlug: slug, valueUsdCents, metadata: { name } });
  }, [slug, name, valueUsdCents]);
  return null;
}