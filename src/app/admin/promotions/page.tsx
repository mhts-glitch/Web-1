import { requireAdmin } from "@/lib/auth";
import { getPromoConfigFresh } from "@/lib/repository/promotions";
import { CATALOG } from "@/lib/data/catalog";
import { PromotionsManager } from "@/components/admin/promotions-manager";
import { BackgroundsManager } from "@/components/admin/backgrounds-manager";
import { defaultBackgrounds } from "@/lib/backgrounds";

export const dynamic = "force-dynamic";

export default async function AdminPromotionsPage() {
  const me = await requireAdmin();
  let error: string | null = null;
  const config = await getPromoConfigFresh().catch((reason: unknown) => {
    error = reason instanceof Error ? reason.message : "Could not load offers";
    return { promotions: [], bulkTiers: [] };
  });
  const products = CATALOG.map((product) => ({ slug: product.slug, name: product.name, brand: product.brand }));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[17px] font-medium text-ivory">Offers, sales & bulk discounts</h2>
        <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ivory/40">
          Create December, flash and brand sales. Live offers show in the top banner, the festive section on the home page, on every
          product card and at checkout — priced in each visitor’s own currency. Use “Announce” to tell WhatsApp subscribers.
          {me.role !== "admin" ? " Only administrators can change offers." : ""}
        </p>
      </div>
      {error ? (
        <div role="alert" className="rounded-2xl border border-red-400/25 bg-red-400/[0.06] p-4 text-[12.5px] text-red-100/80">
          {error} — if the promotions table is missing, apply the latest migration from Database.
        </div>
      ) : null}
      <PromotionsManager spinWheel={"spinWheel" in config ? config.spinWheel : undefined} promotions={config.promotions} tiers={config.bulkTiers} products={products} canManage={me.role === "admin"} />
      <BackgroundsManager initial={("backgrounds" in config && config.backgrounds) || defaultBackgrounds()} canManage={me.role === "admin"} />
    </div>
  );
}
