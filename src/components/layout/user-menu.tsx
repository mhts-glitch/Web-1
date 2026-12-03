"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Heart, LayoutDashboard, Loader2, LogOut, Package, User } from "lucide-react";
import { toast } from "sonner";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type HeaderUser = { fullName: string; role: string; email?: string };

/** Signs out in the browser and on the server, then returns home. */
export function useSignOut() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    try {
      await getSupabaseBrowserClient()?.auth.signOut();
      await fetch("/auth/signout", { method: "POST", redirect: "manual" }).catch(() => undefined);
      toast.success("You are signed out.");
      router.push("/");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }
  return { signOut, busy };
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "M"
  );
}

export function UserMenu({ user }: { user: HeaderUser }) {
  const { signOut, busy } = useSignOut();
  const isStaff = user.role === "admin" || user.role === "staff";
  const item =
    "flex cursor-pointer select-none items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] text-ivory/75 outline-none data-[highlighted]:bg-white/[0.07] data-[highlighted]:text-ivory";

  return (
    <Dropdown.Root>
      <Dropdown.Trigger
        aria-label="Account menu"
        className="hidden size-9 place-items-center rounded-full border border-champagne/40 bg-champagne/10 text-[11px] font-semibold text-champagne-light transition-colors hover:bg-champagne/20 sm:grid"
      >
        {initials(user.fullName)}
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          align="end"
          sideOffset={10}
          className="z-[80] w-64 rounded-2xl border border-white/12 bg-graphite/98 p-2 shadow-luxury backdrop-blur-2xl"
        >
          <div className="px-3 pb-2.5 pt-2">
            <p className="truncate text-[13.5px] font-medium text-ivory">{user.fullName}</p>
            {user.email ? <p className="truncate text-[11.5px] text-ivory/40">{user.email}</p> : null}
          </div>
          <Dropdown.Separator className="my-1 h-px bg-white/8" />
          <Dropdown.Item asChild className={item}>
            <Link href="/account">
              <User className="size-4" /> My account
            </Link>
          </Dropdown.Item>
          <Dropdown.Item asChild className={item}>
            <Link href="/account/orders">
              <Package className="size-4" /> Orders
            </Link>
          </Dropdown.Item>
          <Dropdown.Item asChild className={item}>
            <Link href="/account/wishlist">
              <Heart className="size-4" /> Wishlist
            </Link>
          </Dropdown.Item>
          {isStaff ? (
            <Dropdown.Item asChild className={item}>
              <Link href="/admin">
                <LayoutDashboard className="size-4 text-champagne" /> Admin console
              </Link>
            </Dropdown.Item>
          ) : null}
          <Dropdown.Separator className="my-1 h-px bg-white/8" />
          <Dropdown.Item
            className={`${item} text-red-300/90 data-[highlighted]:text-red-200`}
            onSelect={(event) => {
              event.preventDefault();
              void signOut();
            }}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />} Sign out
          </Dropdown.Item>
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
