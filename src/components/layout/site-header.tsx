"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, LayoutDashboard, LogOut, Menu, MessageCircle, Search, ShoppingBag, User, X } from "lucide-react";
import { UserMenu, useSignOut, type HeaderUser } from "./user-menu";
import { Logo } from "./logo";
import { RegionSwitcher } from "./region-switcher";
import { NAV_LINKS, COMPANY } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/store/cart";
import { useWishlistStore } from "@/store/wishlist";
import { SearchOverlay } from "@/components/search/search-overlay";
import { Button } from "@/components/ui/button";
import { BAG_BUMP_EVENT } from "@/lib/motion-fx";

export function SiteHeader({ user }: { user: HeaderUser | null }) {
  const { signOut, busy: signingOut } = useSignOut();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();
  const cartItems = useCartStore((state) => state.items);
  const wishlistItems = useWishlistStore((state) => state.ids);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const cartCount = cartItems.reduce((total, item) => total + item.quantity, 0);
  const [bagBump, setBagBump] = useState(0);
  useEffect(() => {
    const onBump = () => setBagBump((value) => value + 1);
    window.addEventListener(BAG_BUMP_EVENT, onBump);
    return () => window.removeEventListener(BAG_BUMP_EVENT, onBump);
  }, []);

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-[var(--promo-h,0px)] z-50 transition-all duration-500",
          scrolled ? "border-b border-white/10 bg-ink/85 backdrop-blur-2xl" : "bg-transparent"
        )}
      >
        <div className="container-luxury flex h-[68px] items-center justify-between gap-4">
          <Logo />

          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "relative rounded-full px-3.5 py-2 text-[13px] tracking-[0.01em] transition-colors",
                    active ? "text-ivory" : "text-ivory/60 hover:text-ivory"
                  )}
                >
                  {link.label}
                  {active ? (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute inset-0 -z-10 rounded-full border border-white/10 bg-white/[0.06]"
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5">
            <div className="hidden sm:block">
              <RegionSwitcher />
            </div>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
              className="grid size-9 place-items-center rounded-full text-ivory/70 transition-colors hover:bg-white/[0.06] hover:text-ivory"
            >
              <Search className="size-[18px]" />
            </button>
            <Link
              href="/account/wishlist"
              aria-label="Wishlist"
              className="relative hidden size-9 place-items-center rounded-full text-ivory/70 transition-colors hover:bg-white/[0.06] hover:text-ivory sm:grid"
            >
              <Heart className="size-[18px]" />
              {wishlistItems.length > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-champagne text-[9px] font-bold text-ink">
                  {wishlistItems.length}
                </span>
              ) : null}
            </Link>
            {user ? (
              <UserMenu user={user} />
            ) : (
              <Link
                href="/login"
                aria-label="Sign in"
                className="hidden size-9 place-items-center rounded-full text-ivory/70 transition-colors hover:bg-white/[0.06] hover:text-ivory sm:grid"
              >
                <User className="size-[18px]" />
              </Link>
            )}
            <Link
              href="/cart"
              aria-label={`Shopping bag, ${cartCount} items`}
              className="relative grid size-9 place-items-center rounded-full text-ivory/70 transition-colors hover:bg-white/[0.06] hover:text-ivory"
            >
              <motion.span
                key={bagBump}
                data-bag-target=""
                initial={bagBump ? { scale: 1.45, rotate: -12 } : false}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 12 }}
                className="grid place-items-center"
              >
                <ShoppingBag className="size-[18px]" />
              </motion.span>
              {cartCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-champagne text-[9px] font-bold text-ink">
                  {cartCount}
                </span>
              ) : null}
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="grid size-9 place-items-center rounded-full text-ivory/70 transition-colors hover:bg-white/[0.06] hover:text-ivory lg:hidden"
            >
              <Menu className="size-5" />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[70] bg-ink/97 backdrop-blur-2xl lg:hidden"
          >
            <div className="container-luxury flex h-[68px] items-center justify-between">
              <Logo />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="grid size-10 place-items-center rounded-full border border-white/12 text-ivory/80"
              >
                <X className="size-5" />
              </button>
            </div>
            <nav aria-label="Mobile" className="container-luxury mt-6 flex flex-col">
              {NAV_LINKS.map((link, index) => (
                <motion.div
                  key={link.href}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + index * 0.045, duration: 0.4 }}
                >
                  <Link
                    href={link.href}
                    className="flex items-center justify-between border-b border-white/8 py-4 text-[26px] tracking-tight text-ivory/90"
                  >
                    {link.label}
                    <span className="text-[11px] tracking-[0.2em] text-ivory/25">0{index + 1}</span>
                  </Link>
                </motion.div>
              ))}
              <div className="mt-6 flex flex-col gap-3">
                <RegionSwitcher />
                <Button asChild variant="gold" size="lg">
                  <a href={COMPANY.whatsappBase} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="size-4" /> Chat with a specialist
                  </a>
                </Button>
                <div className="flex gap-3">
                  <Button asChild variant="outline" size="md" className="flex-1">
                    <Link href={user ? "/account" : "/login"}>{user ? "My account" : "Sign in"}</Link>
                  </Button>
                  <Button asChild variant="outline" size="md" className="flex-1">
                    <Link href="/account/wishlist">Wishlist</Link>
                  </Button>
                </div>
                {user && (user.role === "admin" || user.role === "staff") ? (
                  <Button asChild variant="outline" size="md">
                    <Link href="/admin">
                      <LayoutDashboard className="size-4 text-champagne" /> Admin console
                    </Link>
                  </Button>
                ) : null}
                {user ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    disabled={signingOut}
                    onClick={() => void signOut()}
                    className="text-red-300/90 hover:text-red-200"
                  >
                    <LogOut className="size-4" /> Sign out{user.fullName ? ` (${user.fullName.split(" ")[0]})` : ""}
                  </Button>
                ) : null}
              </div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}