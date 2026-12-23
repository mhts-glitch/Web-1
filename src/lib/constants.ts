import type { Country, CurrencyCode, ExchangeRates } from "./types";

export const COMPANY = {
  name: "MAHANDI TECH SUPPLIERS",
  shortName: "MAHANDI",
  location: "Mombasa, Kenya",
  phoneDisplay: "+254 142 508 046",
  phoneE164: "+254142508046",
  whatsappNumber: "254142508046",
  email: "Mahanditechsuppliers@gmail.com",
  whatsappBase: "https://wa.me/254142508046",
  callUrl: "tel:+254142508046",
  emailUrl: "mailto:Mahanditechsuppliers@gmail.com",
  founded: "2018",
  hours: "Mon–Sat, 08:00–19:00 EAT",
  mapUrl: "https://www.google.com/maps/search/?api=1&query=Mombasa%2C%20Kenya"
} as const;

/**
 * Delivery and current promotional offers.
 *
 * The promise is one sentence: every market we serve is delivered within 24
 * hours — same-day in Mombasa for orders confirmed before the cutoff — and the
 * rest of the world is the single exception. Both facts
 * are stated once here and rendered everywhere delivery is mentioned, so copy
 * can never drift between pages, the AI concierge, or the review wall.
 */
export const LOGISTICS = {
  couriers: ["DHL Express", "FedEx Courier Services"],
  courierLabel: "DHL Express or FedEx Courier Services",
  dispatchCutoff: "15:00 EAT",
  sameDayCities: ["Mombasa"],
  /** Delivery window for Kenya, Uganda, Rwanda, Tanzania, Zambia, Zimbabwe and Malawi. */
  regionalWindowHours: 24,
  regionalWindowLabel: "within 24 hours",
  /** The only exception to the 24-hour promise. */
  restOfWorldEta: "2–5 business days",
  /** Free items added to every order while the offer runs. */
  gifts: ["Tempered glass screen protector", "Premium protective back cover"],
  giftsLabel: "Free tempered glass screen protector + premium back cover",
  freeDelivery: true,
  offerNote: "Current offer: free express delivery, plus a screen protector and back cover included with every device.",
  trackingNote: "Every parcel carries a DHL or FedEx tracking number, sent to you on WhatsApp with your MTS reference."
} as const;

/** One line that is safe to render anywhere: the promise plus its exception. */
export const DELIVERY_PROMISE = `Same-day in Mombasa for confirmed orders before ${LOGISTICS.dispatchCutoff}, and ${LOGISTICS.regionalWindowLabel} to Kenya, Uganda, Rwanda, Tanzania, Zambia, Zimbabwe and Malawi. Rest-of-world orders travel by ${LOGISTICS.courierLabel} and typically arrive in ${LOGISTICS.restOfWorldEta}.`;

export function courierFor(countryCode: string) {
  // Kenya runs on both accounts depending on route; long-haul is DHL-first.
  return countryCode === "KE" ? LOGISTICS.couriers[1] : LOGISTICS.couriers[0];
}

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; decimals: number; label: string }> = {
  KES: { symbol: "KSh", decimals: 0, label: "Kenyan Shilling" },
  UGX: { symbol: "USh", decimals: 0, label: "Ugandan Shilling" },
  RWF: { symbol: "FRw", decimals: 0, label: "Rwandan Franc" },
  ZMW: { symbol: "ZK", decimals: 2, label: "Zambian Kwacha" },
  USD: { symbol: "$", decimals: 2, label: "US Dollar" },
  MWK: { symbol: "MK", decimals: 0, label: "Malawian Kwacha" },
  TZS: { symbol: "TSh", decimals: 0, label: "Tanzanian Shilling" },
  ZIG: { symbol: "ZiG", decimals: 2, label: "Zimbabwe Gold (reference)" }
};

export const FALLBACK_RATES: ExchangeRates = {
  KES: 129.5,
  UGX: 3720,
  RWF: 1340,
  ZMW: 27.2,
  USD: 1,
  MWK: 1740,
  TZS: 2550,
  ZIG: 26.5
};

const payment = (id: string, name: string, instructions: string) => ({ id, name, instructions });

export const COUNTRIES: Country[] = [
  {
    code: "KE",
    name: "Kenya",
    currency: "KES",
    flag: "🇰🇪",
    dialCode: "+254",
    cities: ["Mombasa", "Nairobi", "Kisumu", "Nakuru", "Eldoret"],
    paymentMethods: [
      payment("mpesa", "M-Pesa", "Pay to the verified MAHANDI TILL or Paybill shared by our team after confirmation."),
      payment("pickup", "Shop Pickup — Mombasa", "Inspect your device at our Mombasa shop and pay on collection."),
      payment("bank", "Bank Transfer", "Request verified bank details from our team. Never send money to unconfirmed accounts.")
    ],
    deliveryEta: "Same-day in Mombasa · within 24 hours nationwide via DHL / FedEx",
    shippingUsdCents: 0,
    customsNote: "Same-day delivery across Mombasa and within 24 hours to every Kenyan city. Free courier delivery on every order."
  },
  {
    code: "UG",
    name: "Uganda",
    currency: "UGX",
    flag: "🇺🇬",
    dialCode: "+256",
    cities: ["Kampala", "Entebbe", "Jinja", "Mbarara", "Gulu"],
    paymentMethods: [
      payment("mtn-ug", "MTN Mobile Money", "Our team will confirm the registered MTN merchant details on WhatsApp."),
      payment("airtel-ug", "Airtel Money", "Our team will confirm the registered Airtel merchant details on WhatsApp.")
    ],
    deliveryEta: "Within 24 hours to Kampala and across Uganda via DHL Express",
    shippingUsdCents: 0,
    customsNote: "Delivered via DHL Express from Mombasa within 24 hours. We pay import duty and clearance, so there is nothing to pay on delivery."
  },
  {
    code: "RW",
    name: "Rwanda",
    currency: "RWF",
    flag: "🇷🇼",
    dialCode: "+250",
    cities: ["Kigali", "Huye", "Musanze", "Rubavu"],
    paymentMethods: [
      payment("mtn-rw", "MTN Mobile Money", "Our team will confirm the registered MTN merchant details on WhatsApp."),
      payment("airtel-rw", "Airtel Money", "Our team will confirm the registered Airtel merchant details on WhatsApp.")
    ],
    deliveryEta: "Within 24 hours to Kigali and across Rwanda via DHL Express",
    shippingUsdCents: 0,
    customsNote: "Delivery within 24 hours. We pay import duty and clearance, so there is nothing to pay on delivery."
  },
  {
    code: "ZM",
    name: "Zambia",
    currency: "ZMW",
    flag: "🇿🇲",
    dialCode: "+260",
    cities: ["Lusaka", "Kitwe", "Ndola", "Livingstone"],
    paymentMethods: [
      payment("mtn-zm", "MTN Mobile Money", "Our team will confirm the registered MTN collection details on WhatsApp."),
      payment("airtel-zm", "Airtel Money", "Our team will confirm the registered Airtel collection details on WhatsApp.")
    ],
    deliveryEta: "Within 24 hours to Lusaka and across Zambia via DHL Express",
    shippingUsdCents: 0,
    customsNote: "Delivery within 24 hours. We pay import duty and clearance, so there is nothing to pay on delivery."
  },
  {
    code: "ZW",
    name: "Zimbabwe",
    currency: "USD",
    flag: "🇿🇼",
    dialCode: "+263",
    cities: ["Harare", "Bulawayo", "Mutare", "Gweru"],
    paymentMethods: [
      payment("mukuru", "Mukuru", "Receive verified Mukuru recipient instructions directly from our team."),
      payment("western-union-zw", "Western Union", "Receive verified Western Union recipient instructions directly from our team.")
    ],
    deliveryEta: "Within 24 hours to Harare and across Zimbabwe via DHL Express",
    shippingUsdCents: 0,
    customsNote: "USD is used at checkout. ZiG is shown as an indicative reference only. Delivery within 24 hours, with import duty and clearance paid by us."
  },
  {
    code: "MW",
    name: "Malawi",
    currency: "MWK",
    flag: "🇲🇼",
    dialCode: "+265",
    cities: ["Lilongwe", "Blantyre", "Mzuzu"],
    paymentMethods: [
      payment("western-union-mw", "Western Union", "Receive verified Western Union recipient instructions directly from our team.")
    ],
    deliveryEta: "Within 24 hours to Lilongwe and across Malawi via DHL Express",
    shippingUsdCents: 0,
    customsNote: "Delivery within 24 hours. We pay import duty and clearance, so there is nothing to pay on delivery."
  },
  {
    code: "TZ",
    name: "Tanzania",
    currency: "TZS",
    flag: "🇹🇿",
    dialCode: "+255",
    cities: ["Dar es Salaam", "Arusha", "Mwanza", "Dodoma", "Zanzibar"],
    paymentMethods: [
      payment("tigo", "Tigo Pesa", "Our team will confirm the registered Tigo Pesa details on WhatsApp."),
      payment("vodacom", "Vodacom M-Pesa", "Our team will confirm the registered Vodacom M-Pesa details on WhatsApp.")
    ],
    deliveryEta: "Within 24 hours to Dar es Salaam and across Tanzania via DHL Express",
    shippingUsdCents: 0,
    customsNote: "Delivery within 24 hours. We pay import duty and clearance, so there is nothing to pay on delivery."
  },
  {
    code: "US",
    name: "Rest of World",
    currency: "USD",
    flag: "🌍",
    dialCode: "+",
    cities: [],
    paymentMethods: [
      payment("western-union-world", "Western Union", "Receive verified recipient instructions directly from our team."),
      payment("direct", "Direct Arrangement", "Speak with our team to agree a secure payment and delivery method.")
    ],
    deliveryEta: "2–5 business days worldwide via DHL Express / FedEx",
    shippingUsdCents: 0,
    customsNote: "Worldwide delivery with import duty and clearance paid by us. The price you see is the price you pay."
  }
];

export const DEFAULT_COUNTRY = "KE";
export const FALLBACK_COUNTRY = "US";

export function getCountry(code?: string | null): Country {
  return COUNTRIES.find((country) => country.code === code) ?? COUNTRIES.find((country) => country.code === FALLBACK_COUNTRY)!;
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  "pending-contact": "Pending Contact",
  "awaiting-payment": "Awaiting Payment",
  paid: "Paid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled"
};

export const NAV_LINKS = [
  { href: "/shop", label: "Shop" },
  { href: "/iphone", label: "iPhone" },
  { href: "/samsung", label: "Samsung" },
  { href: "/trade-in", label: "Trade In" },
  { href: "/installments", label: "Installments" },
  { href: "/compare", label: "Compare" }
] as const;