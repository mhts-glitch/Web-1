// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FALLBACK_COUNTRY, FALLBACK_RATES, getCountry } from "./constants";
import { readOrderResponse, reserveOrderPayload } from "./orders-response";
import type { OrderIntent, OrderItem } from "./types";

const { createOrderIntent } = vi.hoisted(() => ({ createOrderIntent: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rate-limit", () => ({ trackRateLimit: async () => null }));
vi.mock("@/lib/auth", () => ({ getSessionUser: async () => null }));
vi.mock("@/lib/region", () => ({
  getServerRegion: async () => ({
    country: getCountry("KE"),
    city: "Mombasa",
    currency: "KES",
    source: "default" as const,
    fallbackCountry: getCountry(FALLBACK_COUNTRY)
  })
}));
vi.mock("@/lib/rates", () => ({
  getRateSettings: async () => ({
    rates: FALLBACK_RATES,
    markupBps: 0,
    source: "fallback" as const,
    updatedAt: "2026-12-03T00:00:00.000Z"
  })
}));
vi.mock("@/lib/repository/orders", () => ({ createOrderIntent }));

const { POST } = await import("@/app/api/orders/route");

const order: OrderIntent = {
  id: "5c2c1a0e-0b8e-4a2f-9a5f-1d4a2c3b4d5e",
  reference: "MTS-ORD-2612-DCRXJSE3",
  userId: null,
  customerName: "Test User",
  phone: "+254710910301",
  email: null,
  countryCode: "KE",
  city: "Mombasa",
  address: "",
  currency: "KES",
  unitsPerUsd: FALLBACK_RATES.KES,
  subtotalUsdCents: 139900,
  shippingUsdCents: 0,
  totalUsdCents: 139900,
  totalLocal: 181170.5,
  paymentMethod: "M-Pesa",
  purchaseType: "trade-in",
  status: "pending-contact",
  notes: "Reserve — iPhone 18 Pro Max",
  createdAt: "2026-12-03T19:00:00.000Z"
};

const items: OrderItem[] = [
  {
    id: `${order.id}-item-1`,
    orderId: order.id,
    productId: "iphone-18-pro-max",
    variantId: "iphone-18-pro-max-new-256gb-burgundy",
    productSnapshot: { name: "iPhone 18 Pro Max", brand: "Apple", image: "/images/iphone-18-pro-max.webp" },
    variantSnapshot: { storage: "256GB", color: "Burgundy", condition: "brand-new", sku: "MTS-APL-18PM-256-0B-N" },
    quantity: 1,
    unitPriceUsdCents: 139900,
    unitPriceLocal: 181170.5,
    purchaseType: "trade-in",
    configuration: null
  }
];

const fallback = { totalLocal: 1, totalUsdCents: 1, currency: "KES" };

function reservePayload(purchaseType: "full" | "installment" | "trade-in") {
  return reserveOrderPayload({
    productId: "iphone-18-pro-max",
    variantId: "iphone-18-pro-max-new-256gb-burgundy",
    productName: "iPhone 18 Pro Max",
    purchaseType,
    depositPercent: 40,
    months: 6,
    countryCode: "KE",
    paymentMethod: "M-Pesa",
    contact: { fullName: "  Test User  ", phone: "+254710910301", city: " Mombasa " }
  });
}

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    })
  );
}

describe("reserveOrderPayload", () => {
  it("carries the chosen payment option", () => {
    expect(reservePayload("trade-in").items[0]).toEqual({
      productId: "iphone-18-pro-max",
      variantId: "iphone-18-pro-max-new-256gb-burgundy",
      quantity: 1,
      purchaseType: "trade-in",
      installment: undefined
    });
    expect(reservePayload("full").items[0]?.purchaseType).toBe("full");
  });

  it("attaches the installment plan only to an installment reservation", () => {
    expect(reservePayload("installment").items[0]?.installment).toEqual({ depositPercent: 40, months: 6 });
    expect(reservePayload("trade-in").items[0]?.installment).toBeUndefined();
  });

  it("trims the contact details", () => {
    const payload = reservePayload("full");
    expect(payload.fullName).toBe("Test User");
    expect(payload.city).toBe("Mombasa");
    expect(payload.notes).toBe("Reserve — iPhone 18 Pro Max");
  });
});

describe("readOrderResponse", () => {
  it("rejects a body with the summary at the top level", () => {
    // The shape the checkout used to expect. The route never sends it.
    expect(readOrderResponse({ ok: true }, { ok: true, reference: "MTS-ORD-2612-DCRXJSE3" }, fallback)).toEqual({
      ok: false,
      error: undefined
    });
  });

  it("tolerates a body that is not JSON", () => {
    expect(readOrderResponse({ ok: false }, null, fallback)).toEqual({ ok: false, error: undefined });
    expect(readOrderResponse({ ok: false }, "<html>Bad Gateway</html>", fallback)).toEqual({
      ok: false,
      error: undefined
    });
  });
});

describe("POST /api/orders", () => {
  beforeEach(() => {
    createOrderIntent.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("answers the Reserve form with a confirmation the form can read", async () => {
    createOrderIntent.mockResolvedValue({ order, items });

    const response = await post(reservePayload("trade-in"));
    expect(response.status).toBe(200);
    expect(createOrderIntent).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ items: [expect.objectContaining({ purchaseType: "trade-in" })] }) }));

    const outcome = readOrderResponse(response, await response.json(), fallback);
    expect(outcome).toEqual({
      ok: true,
      order: {
        reference: order.reference,
        totalLocal: 181170.5,
        totalUsdCents: 139900,
        currency: "KES",
        whatsappUrl: expect.stringContaining("wa.me"),
        whatsappText: expect.stringContaining(order.reference)
      }
    });
  });

  it("passes its own message through when the database refuses the order", async () => {
    createOrderIntent.mockRejectedValue(
      Object.assign(new Error("Could not save order: Could not find the table 'public.order_intents' in the schema cache"), {
        code: "PGRST205"
      })
    );

    const response = await post(reservePayload("full"));
    expect(response.status).toBe(500);
    const body = (await response.json()) as { ok: boolean; error: string; code: string };
    expect(body.code).toBe("db_schema_missing");

    const outcome = readOrderResponse(response, body, fallback);
    expect(outcome).toEqual({ ok: false, error: body.error });
  });
});
