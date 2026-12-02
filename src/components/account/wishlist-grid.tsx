"use client";

import Link from "next/link";
import { useWishlistStore } from "@/store/wishlist";
import { ProductCard } from "@/components/product/product-card";
import { CATALOG } from "@/lib/data/catalog";
import { Button } from "@/components/ui/button";

export function WishlistGrid() {
  const ids = useWishlistStore((state) => state.ids);
  const products = CATALOG.filter((product) => ids.includes(product.id));

  if (products.length === 0) {
    return (
      <div className="surface mt-6 p-8 text-center">
        <p className="text-[14px] text-ivory/50">Nothing saved yet.</p>
        <p className="mt-1 text-[12.5px] text-ivory/35">Tap the heart on any device to keep it here.</p>
        <Button asChild variant="outline" className="mt-5">
          <Link href="/shop">Browse the collection</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3">
      {products.map((product, index) => (
        <ProductCard key={product.id} product={product} index={index} />
      ))}
    </div>
  );
}