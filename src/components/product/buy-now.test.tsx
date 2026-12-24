import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FALLBACK_RATES } from "@/lib/constants";
import { CARD_METHOD_NAME } from "@/lib/usdc-shared";
import { createOrderSchema } from "@/lib/validation";
import { RegionProvider } from "@/store/region";
import { getProductBySlug } from "@/lib/data/catalog";
import { NO_BUY_NOW, type BuyNowAccess } from "./buy-now";
import { ProductPurchasePanel } from "./product-purchase-panel";

const turnOn = vi.hoisted(() => vi.fn(async () => ({ ok: true })));
vi.mock("@/app/admin/payments/actions", () => ({ setPayTestModeAction: turnOn }));
vi.mock("@/lib/analytics-client", () => ({ track: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => "/" }));

const product = getProductBySlug("iphone-16")!;
const abroad: BuyNowAccess = { ...NO_BUY_NOW, card: true, detectedCountry: "Germany" };
let zone = "Europe/Berlin";

function show(buyNow: BuyNowAccess, country = "US") {
  return render(
    <RegionProvider initialCountry={country} initialCity="" rates={FALLBACK_RATES} markupBps={0} rateSource="fallback">
      <ProductPurchasePanel product={product} buyNow={buyNow} />
    </RegionProvider>
  );
}
const button = () => screen.queryByRole("button", { name: /buy now/i });

beforeEach(() => {
  zone = "Europe/Berlin";
  const original = Intl.DateTimeFormat.prototype.resolvedOptions;
  vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(function (this: Intl.DateTimeFormat) {
    return { ...original.call(this), timeZone: zone };
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Buy now on the product page", () => {
  it("shows for a visitor abroad, for installments too — as a deposit payment", () => {
    show(abroad);
    expect(button()).toBeTruthy();
    fireEvent.click(screen.getByText("Installments"));
    // The buyer reaches Stripe for the deposit today instead of being told to pay in full.
    expect(screen.getByRole("button", { name: /pay deposit/i })).toBeTruthy();
    expect(screen.queryByText(/choose Full payment above/i)).toBeNull();
  });

  it("orders an installment with its deposit and term, payable online", async () => {
    const orders: unknown[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (url === "/api/orders") {
        orders.push(body);
        return Response.json({ ok: true, order: { reference: "MTS-ORD-2612-ABCDEFGH" }, online: { method: "card", card: true, test: false } });
      }
      if (url === "/api/payments/stripe") return Response.json({ ok: true, url: "https://checkout.stripe.com/c/pay/x" });
      return Response.json({ ok: true });
    }));
    show(abroad);
    fireEvent.click(screen.getByText("Installments"));
    fireEvent.click(screen.getByRole("button", { name: /pay deposit/i }));
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Anna Test" } });
    fireEvent.change(screen.getByLabelText("Email for your receipt"), { target: { value: "anna@example.de" } });
    fireEvent.change(screen.getByLabelText("Phone, with country code"), { target: { value: "+4915112345678" } });
    fireEvent.click(screen.getByRole("button", { name: /^pay deposit/i }));
    await waitFor(() => expect(orders).toHaveLength(1));
    const order = createOrderSchema.parse(orders[0]);
    expect(order.items[0]).toMatchObject({
      purchaseType: "installment",
      installment: { depositPercent: expect.any(Number), months: expect.any(Number) }
    });
  });

  it("stays hidden in Africa, behind a VPN, and while real payments are off", () => {
    show({ ...abroad, card: false });
    expect(button()).toBeNull();
    expect(screen.queryByText(/only admins see this/i)).toBeNull();
    cleanup();
    zone = "Africa/Nairobi";
    show(abroad);
    expect(button()).toBeNull();
  });

  it("offers delivery abroad to a visitor who picked an African country", () => {
    show(abroad, "KE");
    expect(button()).toBeNull();
    fireEvent.click(screen.getByText(/You are in Germany/));
    expect(button()).toBeTruthy();
  });

  it("tells an admin why it is hidden, and shows it anywhere in test mode", () => {
    show({ ...NO_BUY_NOW, admin: { liveOn: false } }, "KE");
    fireEvent.click(screen.getByRole("button", { name: /turn on test mode/i }));
    expect(turnOn).toHaveBeenCalledWith(true);
    cleanup();
    zone = "Africa/Nairobi";
    show({ ...NO_BUY_NOW, card: true, test: true, admin: { liveOn: false } }, "KE");
    expect(button()).toBeTruthy();
  });

  it("orders the chosen quantity, and a second try pays the same order", async () => {
    const orders: unknown[] = [];
    const starts: { reference: string }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (url === "/api/orders") {
        orders.push(body);
        return Response.json({ ok: true, order: { reference: "MTS-ORD-2612-ABCDEFGH" }, online: { method: "card", card: true, test: false } });
      }
      if (url === "/api/payments/stripe") {
        starts.push(body);
        return Response.json({ ok: false, error: "Stripe is busy." }, { status: 400 });
      }
      return Response.json({ ok: true });
    }));
    show(abroad);
    fireEvent.click(screen.getByLabelText("Increase quantity"));
    fireEvent.click(button()!);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Anna Test" } });
    fireEvent.change(screen.getByLabelText("Email for your receipt"), { target: { value: "anna@example.de" } });
    fireEvent.change(screen.getByLabelText("Phone, with country code"), { target: { value: "+4915112345678" } });

    fireEvent.click(screen.getByRole("button", { name: /^pay /i }));
    await screen.findByText(/Stripe is busy/);
    fireEvent.click(screen.getByRole("button", { name: /^pay /i }));
    await waitFor(() => expect(starts).toHaveLength(2));

    expect(orders).toHaveLength(1);
    const order = createOrderSchema.parse(orders[0]);
    expect(order).toMatchObject({ countryCode: "US", paymentMethod: CARD_METHOD_NAME, items: [{ quantity: 2, purchaseType: "full" }] });
    expect(starts[1]!.reference).toBe("MTS-ORD-2612-ABCDEFGH");
  });
});
