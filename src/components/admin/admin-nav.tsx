"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Boxes,
  Calculator,
  CreditCard,
  Database,
  Gift,
  Megaphone,
  Users,
  Image as ImageIcon,
  MessageSquare,
  Settings2,
  Star,
  ShoppingBag,
  Wallet
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: BarChart3 },
  { href: "/admin/traffic", label: "Traffic", icon: Activity },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/promotions", label: "Offers & discounts", icon: Gift },
  { href: "/admin/broadcasts", label: "WhatsApp updates", icon: Megaphone },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/trade-ins", label: "Trade-ins", icon: Wallet },
  { href: "/admin/installments", label: "Installments", icon: Calculator },
  { href: "/admin/messages", label: "Inbox", icon: MessageSquare },
  { href: "/admin/reviews", label: "Reviews", icon: Star },
  { href: "/admin/users", label: "Customers", icon: Users },
  { href: "/admin/media", label: "Media", icon: ImageIcon },
  { href: "/admin/database", label: "Database", icon: Database },
  { href: "/admin/settings", label: "Settings", icon: Settings2 }
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {ITEMS.map((item) => {
        const active = item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] transition-colors",
              active ? "bg-ivory text-ink" : "text-ivory/50 hover:bg-white/[0.05] hover:text-ivory"
            )}
          >
            <item.icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}