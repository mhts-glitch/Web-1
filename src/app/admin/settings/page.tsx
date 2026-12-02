import { getRateSettings } from "@/lib/rates";
import { describePublicConfig } from "@/lib/env";
import { describeAdminKeySource, hasExposedSecretKey } from "@/lib/env.server";
import { hasSupabaseAdminConfig } from "@/lib/supabase/admin";
import { EnvDiagnostics } from "@/components/admin/env-diagnostics";
import { COUNTRIES } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { SettingsForm } from "@/components/admin/settings-form";

export default async function AdminSettingsPage() {
  const rates = await getRateSettings();
  const publicConfig = describePublicConfig();
  const adminKeySource = hasExposedSecretKey()
    ? "NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY — rotate it"
    : describeAdminKeySource();
  const aiProvider = process.env.ANTHROPIC_API_KEY
    ? "anthropic"
    : process.env.OPENAI_API_KEY
      ? "openai"
      : null;
  const rateLimit =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL ? "distributed (Redis)" : "per-instance";

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[17px] font-medium text-ivory">Currency, payments & operations</h2>
        <p className="mt-1 text-[12.5px] text-ivory/40">
          The catalog is priced in USD. Local totals are derived from these rates at request time.
        </p>
      </div>

      <EnvDiagnostics
        urlSource={publicConfig.url}
        publicKeySource={publicConfig.key}
        adminKeySource={adminKeySource}
        supabaseLive={hasSupabaseAdminConfig}
        aiProvider={aiProvider}
        fxSource={rates.source}
        rateLimit={rateLimit}
      />

      <div className="surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[13.5px] font-medium text-ivory">Exchange rates</h3>
          <div className="flex items-center gap-2">
            <Badge variant={rates.source === "live" ? "success" : rates.source === "admin" ? "gold" : "warning"}>
              {rates.source}
            </Badge>
            <span className="text-[10.5px] text-ivory/30">Updated {formatDate(rates.updatedAt)}</span>
          </div>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(["KES", "UGX", "RWF", "ZMW", "USD", "MWK", "TZS"] as const).map((code) => (
            <div key={code} className="rounded-xl border border-white/8 bg-white/[0.02] px-3.5 py-2.5">
              <p className="text-[10px] uppercase tracking-[0.14em] text-ivory/30">{code} per USD</p>
              <p className="mt-0.5 text-[15px] text-ivory">{rates.rates[code].toLocaleString()}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10.5px] leading-relaxed text-ivory/30">
          Source: {process.env.EXCHANGE_RATE_API_URL ? "configured provider" : "bundled reference rates"}. Margin currently{" "}
          {(rates.markupBps / 100).toFixed(2)}%. A failed refresh keeps the last known good snapshot.
        </p>
      </div>

      <SettingsForm initialMarkupBps={rates.markupBps} />

      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-[12px]">
          <thead>
            <tr className="border-b border-white/8 text-[10px] uppercase tracking-[0.14em] text-ivory/30">
              <th className="px-4 py-3 font-normal">Market</th>
              <th className="px-4 py-3 font-normal">Currency</th>
              <th className="px-4 py-3 font-normal">Payment methods</th>
              <th className="px-4 py-3 font-normal">Delivery</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {COUNTRIES.map((country) => (
              <tr key={country.code}>
                <td className="px-4 py-2.5 text-ivory/75">
                  <span aria-hidden className="mr-1.5">{country.flag}</span>
                  {country.name}
                </td>
                <td className="px-4 py-2.5 text-ivory/50">{country.currency}</td>
                <td className="px-4 py-2.5 text-ivory/50">{country.paymentMethods.map((method) => method.name).join(", ")}</td>
                <td className="px-4 py-2.5 text-ivory/40">{country.deliveryEta}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}