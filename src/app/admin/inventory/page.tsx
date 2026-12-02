import { CATALOG } from "@/lib/data/catalog";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/currency";
import { getRateSettings } from "@/lib/rates";

export default async function AdminInventoryPage() {
  const rates = await getRateSettings();
  const totalUnits = CATALOG.reduce(
    (sum, product) => sum + product.variants.reduce((variantSum, variant) => variantSum + variant.stock, 0),
    0
  );
  const totalValue = CATALOG.reduce(
    (sum, product) =>
      sum + product.variants.reduce((variantSum, variant) => variantSum + variant.stock * variant.priceUsdCents, 0),
    0
  );

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-medium text-ivory">Inventory</h2>
          <p className="mt-1 text-[12.5px] text-ivory/40">
            Canonical catalog. Prices are USD cents; local values are derived from the live rate.
          </p>
        </div>
        <div className="flex gap-6 text-right">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-ivory/30">Units</p>
            <p className="text-[18px] text-ivory">{totalUnits}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-ivory/30">Retail value</p>
            <p className="text-[18px] text-champagne-light">{formatMoney(totalValue / 100 * rates.rates.KES, "KES", { compact: true })}</p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {CATALOG.map((product) => {
          const units = product.variants.reduce((sum, variant) => sum + variant.stock, 0);
          return (
            <details key={product.id} className="surface group p-4">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                <div>
                  <p className="text-[13.5px] text-ivory">{product.name}</p>
                  <p className="mt-0.5 text-[11px] text-ivory/35">
                    {product.brand} · {product.variants.length} configurations
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11.5px] text-ivory/45">
                    {formatMoney(product.variants[0]!.priceUsdCents / 100, "USD", { showCode: true })}+
                  </span>
                  <Badge variant={units > 6 ? "success" : units > 0 ? "warning" : "danger"}>{units} units</Badge>
                </div>
              </summary>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-[11.5px]">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-[0.14em] text-ivory/30">
                      <th className="py-2 pr-3 font-normal">SKU</th>
                      <th className="py-2 pr-3 font-normal">Configuration</th>
                      <th className="py-2 pr-3 font-normal">USD</th>
                      <th className="py-2 pr-3 font-normal">KES</th>
                      <th className="py-2 font-normal">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {product.variants.slice(0, 24).map((variant) => (
                      <tr key={variant.id}>
                        <td className="py-2 pr-3 font-mono text-[10.5px] text-ivory/40">{variant.sku}</td>
                        <td className="py-2 pr-3 text-ivory/70">
                          {variant.storage} · {variant.color} · {variant.condition === "brand-new" ? "New" : "CPO"}
                        </td>
                        <td className="py-2 pr-3 text-ivory/60">${(variant.priceUsdCents / 100).toLocaleString()}</td>
                        <td className="py-2 pr-3 text-champagne/80">
                          {formatMoney(variant.priceUsdCents / 100 * rates.rates.KES, "KES", { compact: true })}
                        </td>
                        <td className="py-2 text-ivory/60">{variant.stock}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {product.variants.length > 24 ? (
                  <p className="mt-2 text-[10.5px] text-ivory/25">Showing first 24 of {product.variants.length} configurations.</p>
                ) : null}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}