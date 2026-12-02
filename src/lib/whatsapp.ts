import { COMPANY, getCountry } from "./constants";
import { formatMoney } from "./currency";
import type { CurrencyCode, OrderIntent, OrderItem, PurchaseType } from "./types";

export function whatsappUrl(message: string) {
  return `${COMPANY.whatsappBase}?text=${encodeURIComponent(message)}`;
}

export function purchaseTypeLabel(type: PurchaseType) {
  return type === "full" ? "Full Payment" : type === "installment" ? "Installment" : "Trade-In";
}

export function buildOrderMessage(input: {
  reference: string;
  items: Array<Pick<OrderItem, "productSnapshot" | "variantSnapshot" | "quantity">>;
  totalLocal: number;
  totalUsdCents: number;
  currency: CurrencyCode;
  countryName: string;
  city: string;
  paymentMethod: string;
  purchaseType: PurchaseType;
}) {
  const devices = input.items
    .map(
      ({ productSnapshot, variantSnapshot, quantity }) =>
        `${productSnapshot.name} — ${variantSnapshot.storage}, ${variantSnapshot.color}, ${
          variantSnapshot.condition === "brand-new" ? "Brand New" : "Certified Pre-Owned"
        }${quantity > 1 ? ` × ${quantity}` : ""}`
    )
    .join("; ");

  const lines = [
    `Hello MAHANDI TECH SUPPLIERS! 👋 I would like to place an order (Ref: #${input.reference}):`,
    `📱 Device: ${devices}`,
    `💰 Total Price: ${formatMoney(input.totalLocal, input.currency, { showCode: true })} (${formatMoney(
      input.totalUsdCents / 100,
      "USD",
      { showCode: true }
    )} equiv.)`,
    `🌍 Country & City: ${input.countryName}, ${input.city}`,
    `💳 Preferred Payment Method: ${input.paymentMethod}`,
    `📦 Option: ${purchaseTypeLabel(input.purchaseType)}`,
    "Please guide me on the payment details and delivery timeline."
  ];
  return lines.join("\n");
}

export function buildTradeInMessage(input: {
  reference: string;
  brand: string;
  model: string;
  storage: string;
  batteryHealth: number;
  screenCondition: string;
  bodyCondition: string;
  estimate: string;
  targetDevice?: string;
}) {
  return [
    `Hello MAHANDI TECH SUPPLIERS! 👋 I would like a trade-in assessment (Ref: #${input.reference}):`,
    `📱 Current device: ${input.brand} ${input.model}, ${input.storage}`,
    `🔋 Battery health: ${input.batteryHealth}%`,
    `✨ Condition: Screen ${input.screenCondition}; Body ${input.bodyCondition}`,
    `💎 Estimated credit: ${input.estimate}`,
    `⬆️ Upgrade target: ${input.targetDevice || "Open to recommendations"}`,
    "Please confirm the final valuation and next steps."
  ].join("\n");
}

export function buildInstallmentMessage(input: {
  reference: string;
  device: string;
  deposit: string;
  monthly: string;
  months: number;
  country: string;
}) {
  return [
    `Hello MAHANDI TECH SUPPLIERS! 👋 I would like to apply for an installment plan (Ref: #${input.reference}):`,
    `📱 Device: ${input.device}`,
    `💰 Deposit: ${input.deposit}`,
    `🗓️ Plan: ${input.months} months`,
    `📆 Estimated monthly payment: ${input.monthly}`,
    `🌍 Country: ${input.country}`,
    "Please confirm eligibility, required documents, and reservation details."
  ].join("\n");
}

export function buildOrderWhatsAppLink(order: OrderIntent, items: OrderItem[]) {
  const country = getCountry(order.countryCode);
  return whatsappUrl(
    buildOrderMessage({
      reference: order.reference,
      items,
      totalLocal: order.totalLocal,
      totalUsdCents: order.totalUsdCents,
      currency: order.currency,
      countryName: country.name,
      city: order.city,
      paymentMethod: order.paymentMethod,
      purchaseType: order.purchaseType
    })
  );
}

export function buildAdminCustomerLink(phone: string, reference: string) {
  const digits = phone.replace(/\D/g, "");
  const text = encodeURIComponent(
    `Hello! This is MAHANDI TECH SUPPLIERS regarding your order #${reference}. How can we help you complete your purchase?`
  );
  return `https://wa.me/${digits}?text=${text}`;
}