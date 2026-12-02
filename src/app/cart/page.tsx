import type { Metadata } from "next";
import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Your bag" };

export default async function CartPage() {
  const user = await getSessionUser();
  return (
    <div className="pt-[68px]">
      <div className="container-luxury py-12">
        <p className="eyebrow">Assisted checkout</p>
        <h1 className="display mt-4 text-[clamp(2rem,4.5vw,3.2rem)]">Review & reserve.</h1>
        <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-ivory/50">
          We confirm every order personally. Submit your intent to receive a reference, then finalise payment and delivery with a
          specialist on WhatsApp or by phone.
        </p>
        <div className="mt-10">
          <CheckoutFlow user={user ? { fullName: user.fullName, email: user.email, phone: user.phone ?? null } : null} />
        </div>
      </div>
    </div>
  );
}