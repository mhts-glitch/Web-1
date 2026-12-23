import type { Metadata } from "next";
import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import { getSessionUser } from "@/lib/auth";
import { getServerRegion } from "@/lib/region";
import { countryName } from "@/lib/geo";
import { getPaymentOptions } from "@/lib/repository/payments";

export const metadata: Metadata = { title: "Your bag" };

export default async function CartPage() {
  const user = await getSessionUser();
  const region = await getServerRegion({ profileCountry: user?.countryCode });
  // Offered by IP location (outside Africa), or anywhere to an admin in test mode. The bag shows it only for
  // delivery abroad, which is always priced in USD, and the orders API checks both again.
  const payOptions = await getPaymentOptions({ user, ipCountry: region.ipCountry, ipContinent: region.ipContinent, currency: "USD" });
  return (
    <div className="pt-[68px]">
      <div className="container-luxury py-12">
        <p className="eyebrow">{payOptions.card ? "Secure checkout" : "Assisted checkout"}</p>
        <h1 className="display mt-4 text-[clamp(2rem,4.5vw,3.2rem)]">Review & reserve.</h1>
        <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-ivory/50">
          {payOptions.card
            ? "Reserve your order, then pay securely online. Import duty and delivery are included in the price."
            : "We confirm every order personally. Submit your intent to receive a reference, then finalise payment and delivery with a specialist on WhatsApp or by phone."}
        </p>
        <div className="mt-10">
          <CheckoutFlow
            user={user ? { fullName: user.fullName, email: user.email, phone: user.phone ?? null } : null}
            payOptions={payOptions}
            detectedCountry={region.abroad ? countryName(region.ipCountry) : null}
          />
        </div>
      </div>
    </div>
  );
}
