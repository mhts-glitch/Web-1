"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, LogOut, MessageSquare, Package, ShieldCheck, User, Wallet } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/account", label: "Overview", icon: User },
  { href: "/account/orders", label: "Orders", icon: Package },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/trade-ins", label: "Trade-ins", icon: Wallet },
  { href: "/account/messages", label: "Messages", icon: MessageSquare },
  { href: "/account/security", label: "Security", icon: ShieldCheck }
];

export function AccountNav() {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    await supabase?.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <nav aria-label="Account" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {LINKS.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] transition-colors",
              active ? "bg-white/[0.07] text-ivory" : "text-ivory/50 hover:bg-white/[0.03] hover:text-ivory"
            )}
          >
            <link.icon className="size-4" />
            {link.label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={signOut}
        className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] text-ivory/40 transition-colors hover:text-red-300"
      >
        <LogOut className="size-4" /> Sign out
      </button>
    </nav>
  );
}