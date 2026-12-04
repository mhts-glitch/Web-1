"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Search, X } from "lucide-react";
import { CATALOG, getStartingPrice } from "@/lib/data/catalog";
import { COMPANY } from "@/lib/constants";
import { useRegion } from "@/store/region";

const QUICK = ["iPhone 18 Pro Max", "Galaxy S26 Ultra", "Foldable", "Under $400", "Certified"];

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const { price } = useRegion();
  const router = useRouter();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return CATALOG.filter((product) => product.featured).slice(0, 5);
    if (term === "foldable") return CATALOG.filter((product) => product.family === "Galaxy Z").slice(0, 6);
    if (term.startsWith("under")) return CATALOG.filter((product) => getStartingPrice(product) < 40000).slice(0, 6);
    if (term === "certified") return CATALOG.filter((product) => product.variants.some((v) => v.condition === "certified-pre-owned"));
    return CATALOG.filter((product) =>
      [product.name, product.family, product.brand, product.shortDescription].join(" ").toLowerCase().includes(term)
    ).slice(0, 6);
  }, [query]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] bg-ink/[0.98]"
          role="dialog"
          aria-modal="true"
          aria-label="Search the collection"
        >
          <div className="container-luxury pt-6">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Search the collection</p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="grid size-10 place-items-center rounded-full border border-white/12 text-ivory/70 hover:text-ivory"
              >
                <X className="size-5" />
              </button>
            </div>

            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.05 }}
              className="mt-8"
            >
              <div className="flex items-center gap-4 border-b border-white/15 pb-4">
                <Search className="size-6 text-champagne" />
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      onClose();
                      router.push(`/shop?q=${encodeURIComponent(query)}`);
                    }
                  }}
                  placeholder="Try “iPhone 15 Pro Max” or “foldable”"
                  aria-label="Search products"
                  className="w-full bg-transparent text-[clamp(1.3rem,3vw,2rem)] tracking-tight text-ivory placeholder:text-ivory/25 focus:outline-none"
                />
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {QUICK.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setQuery(tag)}
                    className="rounded-full border border-white/12 px-3.5 py-1.5 text-[12px] text-ivory/60 transition-colors hover:border-champagne/40 hover:text-ivory"
                  >
                    {tag}
                  </button>
                ))}
              </div>

              <ul className="mt-8 divide-y divide-white/8">
                {results.map((product, index) => (
                  <motion.li
                    key={product.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.06 + index * 0.04 }}
                  >
                    <Link
                      href={`/product/${product.slug}`}
                      onClick={onClose}
                      className="group flex items-center gap-4 py-4"
                    >
                      <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-white/[0.04]">
                        <Image src={product.image} alt={product.name} fill sizes="64px" className="object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[16px] text-ivory/90">{product.name}</p>
                        <p className="mt-0.5 truncate text-[12.5px] text-ivory/40">{product.shortDescription}</p>
                      </div>
                      <span className="hidden shrink-0 text-[13px] text-ivory/60 sm:block">From {price(getStartingPrice(product))}</span>
                      <ArrowRight className="size-4 shrink-0 text-ivory/25 transition-transform group-hover:translate-x-1 group-hover:text-champagne" />
                    </Link>
                  </motion.li>
                ))}
                {results.length === 0 ? (
                  <li className="py-10 text-center text-[14px] text-ivory/40">
                    No devices match “{query}”. Try a model name, or{" "}
                    <a href={COMPANY.whatsappBase} className="text-champagne underline-offset-4 hover:underline">
                      ask a specialist
                    </a>
                    .
                  </li>
                ) : null}
              </ul>
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}