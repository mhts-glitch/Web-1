import { describe, expect, it } from "vitest";
import {
  buildAdminCustomerLink,
  buildInstallmentMessage,
  buildOrderMessage,
  buildTradeInMessage,
  purchaseTypeLabel,
  whatsappUrl
} from "./whatsapp";

const items = [
  {
    productSnapshot: { name: "iPhone 16 Pro Max", brand: "Apple" as const, image: "/images/iphone-16-pro-max.webp" },
    variantSnapshot: { storage: "256GB", color: "Desert Titanium", condition: "brand-new" as const, sku: "MTS-APL-16PROMAX-256-1" },
    quantity: 1
  }
];

describe("whatsappUrl", () => {
  it("uses the verified business number and encodes the message", () => {
    const url = whatsappUrl("Hello MAHANDI & team");
    expect(url.startsWith("https://wa.me/254734655171?text=")).toBe(true);
    expect(url).toContain("%26");
  });
});

describe("buildOrderMessage", () => {
  const message = buildOrderMessage({
    reference: "MTS-ORD-2601-ABCDEFGH",
    items,
    totalLocal: 155_400,
    totalUsdCents: 120_000,
    currency: "KES",
    countryName: "Kenya",
    city: "Mombasa",
    paymentMethod: "M-Pesa",
    purchaseType: "full"
  });

  it("includes the order reference", () => {
    expect(message).toContain("MTS-ORD-2601-ABCDEFGH");
  });

  it("includes the full device configuration", () => {
    expect(message).toContain("iPhone 16 Pro Max");
    expect(message).toContain("256GB");
    expect(message).toContain("Desert Titanium");
    expect(message).toContain("Brand New");
  });

  it("includes local and USD totals", () => {
    expect(message).toContain("KSh 155,400");
    expect(message).toContain("$ 1,200.00");
  });

  it("includes country, city, payment method and purchase option", () => {
    expect(message).toContain("Kenya, Mombasa");
    expect(message).toContain("M-Pesa");
    expect(message).toContain("Full Payment");
  });

  it("lists multiple devices on one line", () => {
    const multi = buildOrderMessage({
      reference: "MTS-ORD-2601-ABCDEFGH",
      items: [...items, ...items],
      totalLocal: 310_800,
      totalUsdCents: 240_000,
      currency: "KES",
      countryName: "Kenya",
      city: "Nairobi",
      paymentMethod: "M-Pesa",
      purchaseType: "full"
    });
    expect(multi).toContain("; iPhone 16 Pro Max");
  });
});

describe("purchaseTypeLabel", () => {
  it("maps each purchase option", () => {
    expect(purchaseTypeLabel("full")).toBe("Full Payment");
    expect(purchaseTypeLabel("installment")).toBe("Installment");
    expect(purchaseTypeLabel("trade-in")).toBe("Trade-In");
  });
});

describe("buildTradeInMessage", () => {
  it("contains the assessment details", () => {
    const message = buildTradeInMessage({
      reference: "MTS-TRD-2601-ABCDEFGH",
      brand: "Apple",
      model: "iPhone 13",
      storage: "128GB",
      batteryHealth: 89,
      screenCondition: "good",
      bodyCondition: "fair",
      estimate: "KSh 38,000 – KSh 45,000",
      targetDevice: "iPhone 16 Pro"
    });
    expect(message).toContain("MTS-TRD-2601-ABCDEFGH");
    expect(message).toContain("iPhone 13");
    expect(message).toContain("89%");
    expect(message).toContain("KSh 38,000");
    expect(message).toContain("iPhone 16 Pro");
  });
});

describe("buildInstallmentMessage", () => {
  it("contains plan terms", () => {
    const message = buildInstallmentMessage({
      reference: "MTS-INS-2601-ABCDEFGH",
      device: "Samsung Galaxy S25 Ultra — 256GB",
      deposit: "KSh 51,800",
      monthly: "KSh 21,000",
      months: 6,
      country: "Kenya"
    });
    expect(message).toContain("MTS-INS-2601-ABCDEFGH");
    expect(message).toContain("6 months");
    expect(message).toContain("KSh 21,000");
  });
});

describe("buildAdminCustomerLink", () => {
  it("normalises the customer phone into a wa.me link", () => {
    const link = buildAdminCustomerLink("+254 734 655 171", "MTS-ORD-2601-ABCDEFGH");
    expect(link.startsWith("https://wa.me/254734655171?text=")).toBe(true);
    expect(link).toContain("MTS-ORD-2601-ABCDEFGH");
  });
});
describe("delivery and current offer", () => {
  const base = {
    reference: "MTS-ORD-2601-ZZZZZZZZ",
    items,
    totalLocal: 155_400,
    totalUsdCents: 120_000,
    currency: "KES" as const,
    countryName: "Kenya",
    city: "Mombasa",
    paymentMethod: "M-Pesa",
    purchaseType: "full" as const
  };

  it("states the courier, the free delivery offer and the free accessories", () => {
    const message = buildOrderMessage(base);
    expect(message).toContain("DHL Express");
    expect(message).toContain("FedEx Courier Services");
    expect(message).toContain("free express courier");
    expect(message).toContain("Tempered glass screen protector");
    expect(message).toContain("Premium protective back cover");
  });

  it("includes the delivery area when the customer gives one", () => {
    expect(buildOrderMessage({ ...base, address: "Nyali, near City Mall" })).toContain("Nyali, near City Mall");
  });

  it("carries the same promise into installment applications", () => {
    const message = buildInstallmentMessage({
      reference: "MTS-INS-2601-ZZZZZZZZ",
      device: "iPhone 16 Pro — 256GB",
      deposit: "KSh 60,000",
      monthly: "KSh 18,000",
      months: 6,
      country: "Kenya"
    });
    expect(message).toContain("free express courier");
    expect(message).toContain("Tempered glass screen protector");
  });
});
