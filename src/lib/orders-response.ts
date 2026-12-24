import type { PurchaseType } from "./types";

export type OrderSummary = {
  reference: string;
  totalLocal: number;
  totalUsdCents: number;
  currency: string;
};

export type OrderConfirmation = OrderSummary & {
  whatsappUrl: string;
  whatsappText: string;
  /** Secret that lets this browser pay the order in USDC; only for USDC orders. */
  usdcToken?: string;
  /** Set for orders paid online (card or USDC) on this site. */
  online?: { method: "card" | "usdc"; card: boolean; test: boolean };
};

type OrderResponseBody = {
  ok?: boolean;
  error?: string;
  order?: Partial<OrderSummary>;
  whatsappUrl?: string;
  whatsappText?: string;
  usdc?: { token?: string };
  online?: { method?: string; card?: boolean; test?: boolean };
};

/**
 * Reads the body of POST /api/orders.
 *
 * The route nests the summary under `order`. The checkout once read
 * `reference` from the top level, so it rejected every order the server had
 * saved. Both callers go through this one function, and a test feeds it the
 * route's real response.
 */
export function readOrderResponse(
  response: { ok: boolean },
  body: unknown,
  fallback: Omit<OrderSummary, "reference">
): { ok: true; order: OrderConfirmation } | { ok: false; error?: string } {
  const data: OrderResponseBody = body && typeof body === "object" ? (body as OrderResponseBody) : {};
  const reference = data.order?.reference;
  if (!response.ok || data.ok !== true || typeof reference !== "string" || reference.length === 0) {
    return { ok: false, error: data.error };
  }

  return {
    ok: true,
    order: {
      reference,
      totalLocal: data.order?.totalLocal ?? fallback.totalLocal,
      totalUsdCents: data.order?.totalUsdCents ?? fallback.totalUsdCents,
      currency: data.order?.currency ?? fallback.currency,
      whatsappUrl: data.whatsappUrl ?? "",
      whatsappText: data.whatsappText ?? "",
      ...(typeof data.usdc?.token === "string" ? { usdcToken: data.usdc.token } : {}),
      ...(data.online && (data.online.method === "card" || data.online.method === "usdc")
        ? { online: { method: data.online.method, card: Boolean(data.online.card), test: Boolean(data.online.test) } }
        : {})
    }
  };
}

/**
 * The body the Reserve form posts for one device.
 *
 * It carries the payment option chosen on the product page. The form once
 * always sent `full`, so a trade-in or installment reservation reached the
 * team as a full-payment order.
 */
export function reserveOrderPayload(input: {
  productId: string;
  variantId: string;
  productName: string;
  purchaseType: PurchaseType;
  depositPercent: number;
  months: number;
  tradeIn?: { model: string; estimatedCreditUsdCents: number };
  countryCode: string;
  paymentMethod: string;
  contact: { fullName: string; phone: string; city: string };
}) {
  return {
    fullName: input.contact.fullName.trim(),
    phone: input.contact.phone.trim(),
    email: "",
    countryCode: input.countryCode,
    city: input.contact.city.trim(),
    address: "",
    notes: `Reserve — ${input.productName}`,
    paymentMethod: input.paymentMethod,
    items: [
      {
        productId: input.productId,
        variantId: input.variantId,
        quantity: 1,
        purchaseType: input.purchaseType,
        installment: input.purchaseType === "installment" ? { depositPercent: input.depositPercent, months: input.months } : undefined,
        tradeIn: input.purchaseType === "trade-in" && input.tradeIn ? input.tradeIn : undefined
      }
    ]
  };
}
