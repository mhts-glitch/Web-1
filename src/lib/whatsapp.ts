import { COMPANY, LOGISTICS, getCountry } from "./constants";
import { formatMoney } from "./currency";
import type { CurrencyCode, OrderIntent, OrderItem, PurchaseType } from "./types";

export function whatsappUrl(message: string) {
  return `${COMPANY.whatsappBase}?text=${encodeURIComponent(message)}`;
}

/** Typed, pre-filled email so the same summary can go out over mail. */
export function emailUrl(subject: string, body: string) {
  return `mailto:${COMPANY.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function purchaseTypeLabel(type: PurchaseType) {
  return type === "full" ? "Full Payment" : type === "installment" ? "Installment" : "Trade-In";
}

const GIFTS_LINE = `🎁 Included free: ${LOGISTICS.gifts.join(" + ")}`;
const DELIVERY_LINE = `🚚 Delivery: free express courier (${LOGISTICS.couriers.join(" / ")}) · same-day in Mombasa, ${LOGISTICS.regionalWindowLabel} to Kenya, Uganda, Rwanda, Tanzania, Zambia, Zimbabwe & Malawi`;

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
  address?: string;
  notes?: string;
  /** Pre-formatted savings line, e.g. "KSh 12,000 KES (December Festive Sale -30%)". */
  savings?: string;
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
    input.savings ? `🎉 Discount applied: ${input.savings}` : null,
    input.address ? `📍 Delivery area: ${input.address}` : null,
    `💳 Preferred Payment Method: ${input.paymentMethod}`,
    `📦 Option: ${purchaseTypeLabel(input.purchaseType)}`,
    DELIVERY_LINE,
    GIFTS_LINE,
    input.notes ? `📝 Notes: ${input.notes}` : null,
    "Please guide me on the payment details and delivery timeline."
  ].filter(Boolean);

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
    DELIVERY_LINE,
    GIFTS_LINE,
    "Please confirm eligibility, required documents, and reservation details."
  ].join("\n");
}

/** Short enquiry used by the product page when the visitor has not built a bag. */
export function buildProductEnquiryMessage(input: {
  productName: string;
  storage?: string;
  color?: string;
  condition?: string;
  priceLocal?: string;
  countryName?: string;
  city?: string;
}) {
  return [
    `Hello MAHANDI TECH SUPPLIERS! 👋 I would like to order:`,
    `📱 ${input.productName}${input.storage ? ` — ${input.storage}` : ""}${input.color ? `, ${input.color}` : ""}${
      input.condition ? `, ${input.condition}` : ""
    }`,
    input.priceLocal ? `💰 Listed price: ${input.priceLocal}` : null,
    input.countryName ? `🌍 Delivery to: ${input.countryName}${input.city ? `, ${input.city}` : ""}` : null,
    DELIVERY_LINE,
    GIFTS_LINE,
    "Please confirm availability and send me the payment details."
  ]
    .filter(Boolean)
    .join("\n");
}

export const CUSTOM_MESSAGE = {
  general: [
    `Hello MAHANDI TECH SUPPLIERS! 👋`,
    "I would like help choosing a device.",
    "Please share available models, current prices, and delivery timelines."
  ].join("\n"),
  delivery: [
    `Hello MAHANDI TECH SUPPLIERS! 👋`,
    "I would like to confirm delivery to my location.",
    DELIVERY_LINE,
    GIFTS_LINE,
    "Please confirm the delivery time for my address."
  ].join("\n"),
  support: [
    `Hello MAHANDI TECH SUPPLIERS! 👋`,
    "I need help with an existing order.",
    "My reference is #MTS-",
    "Please advise on the next step."
  ].join("\n")
} as const;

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
      purchaseType: order.purchaseType,
      address: order.address,
      notes: order.notes ?? undefined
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
