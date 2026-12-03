"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Home, LayoutGrid, ShoppingBag, Sparkles, User } from "lucide-react";
import { useCartStore } from "@/store/cart";
import { usePromotions } from "@/store/promotions";
import { BAG_BUMP_EVENT } from "@/lib/motion-fx";
import { cn } from "@/lib/utils";

function useBagBump() {
  const [bump, setBump] = useState(0);
  useEffect(() => {
    const onBump = () => setBump((value) => value + 1);
    window.addEventListener(BAG_BUMP_EVENT, onBump);
    return () => window.removeEventListener(BAG_BUMP_EVENT, onBump);
  }, []);
  return bump;
}

function TabBarInner({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const count = useCartStore((state) => state.items.reduce((total, item) => total + item.quantity, 0));
  const { live } = usePromotions();
  const bump = useBagBump();
  const dealsOn = pathname === "/shop" && params.get("offer") === "1";

  if (pathname.startsWith("/admin")) return null;

  const tabs = [
    { href: "/", label: "Home", icon: Home, active: pathname === "/" },
    { href: "/shop", label: "Shop", icon: LayoutGrid, active: (pathname.startsWith("/shop") && !dealsOn) || pathname.startsWith("/product") || pathname === "/iphone" || pathname === "/samsung" },
    { href: "/shop?offer=1", label: live.length ? "Deals" : "Offers", icon: Sparkles, active: dealsOn, hot: live.length > 0 },
    { href: "/cart", label: "Bag", icon: ShoppingBag, active: pathname === "/cart", bag: true },
    { href: signedIn ? "/account" : "/login", label: signedIn ? "Account" : "Sign in", icon: User, active: pathname.startsWith("/account") || pathname === "/login" }
  ];

  return (
    <nav aria-label="Quick navigation" className="mobile-tab-bar fixed inset-x-0 bottom-0 z-[60] border-t border-white/10 bg-ink/90 backdrop-blur-2xl lg:hidden">
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5">
        {tabs.map((tab) => (
          <li key={tab.label}>
            <Link
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={cn("relative flex h-full flex-col items-center justify-center gap-1 text-[10px] tracking-wide transition-colors", tab.active ? "text-ivory" : "text-ivory/45")}
            >
              {tab.active ? (
                <motion.span layoutId="tab-active" className="absolute top-0 h-[2px] w-8 rounded-full bg-champagne" transition={{ type: "spring", stiffness: 500, damping: 36 }} />
              ) : null}
              <motion.span
                key={tab.bag ? bump : undefined}
                data-bag-target={tab.bag ? "" : undefined}
                initial={tab.bag && bump ? { scale: 1.35 } : false}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 14 }}
                className="relative"
              >
                <tab.icon className={cn("size-[19px]", tab.hot && "text-champagne")} />
                {tab.bag && count > 0 ? (
                  <span className="absolute -right-2 -top-1.5 grid size-4 place-items-center rounded-full bg-champagne text-[9px] font-bold text-ink">{count}</span>
                ) : null}
                {tab.hot ? <span className="absolute -right-1 -top-0.5 size-1.5 animate-ping rounded-full bg-champagne" /> : null}
              </motion.span>
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Thumb-reach navigation on phones and tablets; hidden on desktop and in the admin. */
export function MobileTabBar({ signedIn }: { signedIn: boolean }) {
  return (
    <Suspense fallback={null}>
      <TabBarInner signedIn={signedIn} />
    </Suspense>
  );
}
