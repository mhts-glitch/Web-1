import { MEDIA_ASSETS, MEDIA_PENDING } from "@/lib/data/media";
import { CATALOG } from "@/lib/data/catalog";
import { Badge } from "@/components/ui/badge";

export default async function AdminMediaPage() {
  const mapped = new Set(CATALOG.map((product) => product.image));

  return (
    <div>
      <h2 className="text-[17px] font-medium text-ivory">Media integrity</h2>
      <p className="mt-1 text-[12.5px] text-ivory/40">
        Every product image path is verified against the registry. Nothing ships with a guessed or external URL.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="surface p-4">
          <p className="text-[10px] uppercase tracking-[0.16em] text-ivory/30">Assets</p>
          <p className="mt-1 text-[20px] text-ivory">{MEDIA_ASSETS.length}</p>
        </div>
        <div className="surface p-4">
          <p className="text-[10px] uppercase tracking-[0.16em] text-ivory/30">Product images mapped</p>
          <p className="mt-1 text-[20px] text-emerald-300">{mapped.size}</p>
        </div>
        <div className="surface p-4">
          <p className="text-[10px] uppercase tracking-[0.16em] text-ivory/30">Awaiting final photography</p>
          <p className="mt-1 text-[20px] text-amber-200">{MEDIA_PENDING.length}</p>
        </div>
      </div>

      <div className="surface mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-[12px]">
          <thead>
            <tr className="border-b border-white/8 text-[10px] uppercase tracking-[0.14em] text-ivory/30">
              <th className="px-4 py-3 font-normal">Asset</th>
              <th className="px-4 py-3 font-normal">Label</th>
              <th className="px-4 py-3 font-normal">Dimensions</th>
              <th className="px-4 py-3 font-normal">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {MEDIA_ASSETS.map((asset) => (
              <tr key={asset.path}>
                <td className="px-4 py-2.5 font-mono text-[10.5px] text-ivory/45">{asset.path}</td>
                <td className="px-4 py-2.5 text-ivory/75">{asset.label}</td>
                <td className="px-4 py-2.5 text-ivory/40">{asset.ratio}</td>
                <td className="px-4 py-2.5">
                  <Badge variant={asset.status === "ready" ? "success" : "warning"}>{asset.status}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 rounded-xl border border-white/8 bg-white/[0.02] p-4 text-[11.5px] leading-relaxed text-ivory/40">
        To replace an asset: export a 4:5 WebP at 1200px width (or greater), keep the same filename, and deploy. Then update the
        status row above. Samsung renders currently in use are illustrative studio compositions and must be replaced with supplier
        photography before launch.
      </div>
    </div>
  );
}