"use client";

import { useMemo, useState } from "react";
import { Calculator, Gift, Info, Truck } from "lucide-react";
import { COUNTRIES, DELIVERY_PROMISE, LOGISTICS, courierFor } from "@/lib/constants";
import { useRegion } from "@/store/region";
import { formatMoney } from "@/lib/currency";
import { Label } from "@/components/ui/input";
import { CATALOG, getStartingPrice } from "@/lib/data/catalog";

export function ShippingEstimator() {
  const { currency, rates, setCountry } = useRegion();
  const [countryCode, setCountryCode] = useState("KE");
  const [deviceValueUsd, setDeviceValueUsd] = useState(getStartingPrice(CATALOG[0]!) / 100);
  const [insured, setInsured] = useState(true);

  const country = COUNTRIES.find((entry) => entry.code === countryCode) ?? COUNTRIES[0]!;
  const rate = rates[country.currency] ?? 1;

  const estimate = useMemo(() => {
    const shipping = country.shippingUsdCents / 100;
    const insurance = insured ? Math.max(8, deviceValueUsd * 0.015) : 0;
    const clearance = country.code === "KE" ? 0 : Math.max(0, deviceValueUsd * 0.04);
    const total = deviceValueUsd + shipping + insurance + clearance;
    return {
      shipping,
      insurance,
      clearance,
      total,
      local: {
        shipping: shipping * rate,
        insurance: insurance * rate,
        clearance: clearance * rate,
        total: total * rate,
        device: deviceValueUsd * rate
      }
    };
  }, [country, deviceValueUsd, insured, rate]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <div className="surface p-6">
        <div className="flex items-center gap-2">
          <Calculator className="size-4 text-champagne" />
          <h2 className="text-[14px] font-medium text-ivory">Landed cost estimator</h2>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="ship-country">Destination</Label>
            <select
              id="ship-country"
              value={countryCode}
              onChange={(event) => {
                setCountryCode(event.target.value);
                setCountry(event.target.value);
              }}
              className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-graphite px-3 text-[13px] text-ivory focus:border-champagne/50 focus:outline-none"
            >
              {COUNTRIES.map((entry) => (
                <option key={entry.code} value={entry.code}>
                  {entry.flag} {entry.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="ship-value">Device value (USD)</Label>
            <input
              id="ship-value"
              type="number"
              min={99}
              step={10}
              value={deviceValueUsd}
              onChange={(event) => setDeviceValueUsd(Math.max(99, Number(event.target.value)))}
              className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-white/[0.03] px-3 text-[13px] text-ivory focus:border-champagne/50 focus:outline-none"
            />
          </div>
        </div>

        <label className="mt-4 flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3 text-[12.5px] text-ivory/65">
          Include transit insurance
          <input type="checkbox" checked={insured} onChange={(event) => setInsured(event.target.checked)} className="size-4 accent-champagne" />
        </label>

        <div className="mt-5 space-y-2.5 rounded-xl border border-white/8 bg-white/[0.02] p-4 text-[12.5px]">
          {[
            ["Device", formatMoney(estimate.local.device, country.currency)],
            ["Delivery", estimate.local.shipping === 0 ? "Included" : formatMoney(estimate.local.shipping, country.currency)],
            ["Insurance", insured ? formatMoney(estimate.local.insurance, country.currency) : "—"],
            ["Estimated clearance", country.code === "KE" ? "Not applicable" : formatMoney(estimate.local.clearance, country.currency)]
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between">
              <span className="text-ivory/40">{label}</span>
              <span className="text-ivory/80">{value}</span>
            </div>
          ))}
          <div className="flex items-baseline justify-between border-t border-white/8 pt-3">
            <span className="text-ivory/60">Indicative landed total</span>
            <span className="text-[16px] text-champagne-light">{formatMoney(estimate.local.total, country.currency)}</span>
          </div>
        </div>

        <p className="mt-3 flex items-start gap-2 text-[10.5px] leading-relaxed text-ivory/30">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          Clearance is an estimate only. Exact duties depend on destination customs assessment and are confirmed in writing by
          our team before you pay. {country.customsNote}
        </p>
      </div>

      <div className="surface p-6">
        <p className="text-[10.5px] uppercase tracking-[0.2em] text-ivory/35">Delivery to {country.name}</p>
        <p className="mt-3 display text-[clamp(1.5rem,2.6vw,2rem)]">{country.deliveryEta}</p>
        <p className="mt-2 flex items-start gap-2 text-[12px] leading-relaxed text-ivory/50">
          <Truck className="mt-0.5 size-3.5 shrink-0 text-champagne" />
          Carried by {courierFor(country.code)} ·{" "}
          {country.code === "KE"
            ? `dispatch before ${LOGISTICS.dispatchCutoff} for same-day in Mombasa.`
            : country.code === "US"
              ? `rest-of-world delivery, typically ${LOGISTICS.restOfWorldEta}.`
              : `dispatched from Mombasa and delivered ${LOGISTICS.regionalWindowLabel}.`}
        </p>
        <p className="mt-2 flex items-start gap-2 text-[12px] leading-relaxed text-ivory/50">
          <Gift className="mt-0.5 size-3.5 shrink-0 text-champagne" />
          {LOGISTICS.giftsLabel} included free with every device.
        </p>
        <p className="mt-2 text-[12.5px] leading-relaxed text-ivory/45">
          Paying via {country.paymentMethods.map((method) => method.name).join(" or ")}. Our team confirms the recipient name and
          amount before any transfer.
        </p>
        <div className="mt-5 space-y-2 border-t border-white/8 pt-4 text-[11.5px] text-ivory/40">
          <p>· {DELIVERY_PROMISE}</p>
          <p>· {LOGISTICS.trackingNote}</p>
          <p>· Every shipment includes a handover record matched to your MTS reference.</p>
          <p>· Mombasa pickup available during shop hours.</p>
        </div>
        <p className="mt-4 text-[10.5px] text-ivory/25">Prices in {currency === country.currency ? currency : country.currency}.</p>
      </div>
    </div>
  );
}