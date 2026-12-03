import Link from "next/link";
import { ArrowRight, Heart, Package, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listOrdersForUser } from "@/lib/repository/orders";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { WhatsappUpdatesCard } from "@/components/account/whatsapp-updates-card";
import { SpinWheelLauncher } from "@/components/marketing/spin-wheel";

export default async function AccountOverviewPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const user = await requireUser();
  const orders = await listOrdersForUser(user.id).catch(() => []);
  const latest = orders.slice(0, 3);

  return (
    <div className="space-y-8">
      {error === "forbidden" ? (
        <div role="alert" className="rounded-2xl border border-amber-400/30 bg-amber-400/[0.07] p-4 text-[12.5px] text-amber-100/85">
          The admin console is restricted to authorised administrator accounts. You are signed in as {user.email}.
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Order intents", value: orders.length, icon: Package, href: "/account/orders" },
          { label: "Account status", value: "Active", icon: Sparkles, href: "/account/security" },
          { label: "Wishlist", value: "Open", icon: Heart, href: "/account/wishlist" }
        ].map((stat) => (
          <Link key={stat.label} href={stat.href} className="surface group p-5 transition-colors hover:border-champagne/25">
            <stat.icon className="size-4 text-champagne" />
            <p className="mt-4 text-[10.5px] uppercase tracking-[0.2em] text-ivory/35">{stat.label}</p>
            <p className="mt-1 text-[22px] font-medium text-ivory">{stat.value}</p>
          </Link>
        ))}
      </div>

      <WhatsappUpdatesCard phone={user.phone ?? null} countryCode={user.countryCode ?? null} optIn={Boolean(user.whatsappOptIn)} />
      <SpinWheelLauncher label="Subscriber reward: spin the wheel" />

      <div className="surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-medium text-ivory">Recent orders</h2>
          <Link href="/account/orders" className="text-[12px] text-champagne hover:text-champagne-light">
            View all
          </Link>
        </div>
        {latest.length === 0 ? (
          <div className="mt-6 rounded-xl border border-white/8 bg-white/[0.02] p-6 text-center">
            <p className="text-[13.5px] text-ivory/50">No orders yet. Your first device is a click away.</p>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link href="/shop">
                Explore the collection <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-white/8">
            {latest.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="text-[13.5px] text-ivory">{order.reference}</p>
                  <p className="mt-0.5 text-[11.5px] text-ivory/35">
                    {formatDate(order.createdAt)} · {order.city}, {order.countryCode}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={order.status === "delivered" ? "success" : order.status === "cancelled" ? "danger" : "gold"}>
                    {ORDER_STATUS_LABELS[order.status] ?? order.status}
                  </Badge>
                  <Link href={`/track?ref=${order.reference}`} className="text-[12px] text-champagne hover:text-champagne-light">
                    Track
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="surface flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[15px] font-medium text-ivory">Need something specific?</h2>
          <p className="mt-1 text-[12.5px] text-ivory/45">Our specialists can source configurations not listed on the site.</p>
        </div>
        <Button asChild variant="gold">
          <Link href="/account/messages">Message our team</Link>
        </Button>
      </div>
    </div>
  );
}