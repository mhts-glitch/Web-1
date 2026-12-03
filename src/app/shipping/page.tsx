import type { Metadata } from "next";
import { PageHero } from "@/components/layout/page-hero";
import { ShippingEstimator } from "@/components/tools/shipping-estimator";
import { OfferStrip } from "@/components/marketing/offer-strip";
import { COUNTRIES, courierFor } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Shipping & landed cost",
  description:
    "Delivery timelines and landed-cost estimates from Mombasa to Kenya, Uganda, Rwanda, Tanzania, Zambia, Zimbabwe, Malawi and worldwide."
};

export default function ShippingPage() {
  return (
    <div className="pt-[68px]">
      <PageHero
        eyebrow="Shipping"
        title="From Mombasa, to your door."
        description="Delivery within 24 hours to Kenya, Uganda, Rwanda, Tanzania, Zambia, Zimbabwe and Malawi, DHL Express or FedEx worldwide, and landed cost quoted before you pay."
      />
      <OfferStrip />
      <section className="container-luxury py-10">
        <ShippingEstimator />
      </section>
      <section className="container-luxury pb-16">
        <div className="surface overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-white/8 text-[10px] uppercase tracking-[0.14em] text-ivory/30">
                <th className="px-4 py-3 font-normal">Market</th>
                <th className="px-4 py-3 font-normal">Currency</th>
                <th className="px-4 py-3 font-normal">Delivery estimate</th>
                <th className="px-4 py-3 font-normal">Courier</th>
                <th className="px-4 py-3 font-normal">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {COUNTRIES.map((country) => (
                <tr key={country.code}>
                  <td className="px-4 py-3 text-ivory/75">
                    <span aria-hidden className="mr-1.5">{country.flag}</span>
                    {country.name}
                  </td>
                  <td className="px-4 py-3 text-ivory/45">{country.currency}</td>
                  <td className="px-4 py-3 text-ivory/55">{country.deliveryEta}</td>
                  <td className="px-4 py-3 text-ivory/50">{courierFor(country.code)}</td>
                  <td className="px-4 py-3 text-ivory/35">{country.customsNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}