import type { Country, CurrencyCode, ExchangeRates } from "./types";

export const COMPANY = {
  name: "MAHANDI TECH SUPPLIERS",
  shortName: "MAHANDI",
  location: "Mombasa, Kenya",
  phoneDisplay: "+254 713 702 027",
  phoneE164: "+254713702027",
  whatsappNumber: "254713702027",
  email: "Mahanditechsuppliers@gmail.com",
  whatsappBase: "https://wa.me/254713702027",
  callUrl: "tel:+254713702027",
  emailUrl: "mailto:Mahanditechsuppliers@gmail.com",
  founded: "2018",
  mapUrl: "https://www.google.com/maps/search/?api=1&query=Mombasa%2C%2Kenya"
} as const;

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
    deliveryEta: "Same day in Mombasa · 1–2 days nationwide",
    shippingUsdCents: 0,
    customsNote: "Kenyan orders include local delivery or Mombasa pickup."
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
    deliveryEta: "3–5 business days to Kampala",
    shippingUsdCents: 2800,
    customsNote: "Cross-border delivery is coordinated from Mombasa; any destination clearance charges are confirmed before payment."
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
    deliveryEta: "4–6 business days to Kigali",
    shippingUsdCents: 3500,
    customsNote: "Delivery and any applicable destination charges are confirmed before payment."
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
    deliveryEta: "5–8 business days to Lusaka",
    shippingUsdCents: 4500,
    customsNote: "Shipping and destination clearance are confirmed before payment."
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
    deliveryEta: "5–8 business days to Harare",
    shippingUsdCents: 4500,
    customsNote: "USD is used at checkout. ZiG is shown as an indicative reference only."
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
    deliveryEta: "5–8 business days to Lilongwe",
    shippingUsdCents: 4800,
    customsNote: "Shipping and destination clearance are confirmed before payment."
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
    deliveryEta: "2–4 business days to Dar es Salaam",
    shippingUsdCents: 2500,
    customsNote: "Delivery and any applicable destination charges are confirmed before payment."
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
    deliveryEta: "Quoted individually",
    shippingUsdCents: 6500,
    customsNote: "International delivery, insurance, and clearance are quoted before payment."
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