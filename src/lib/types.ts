export type Brand = "Apple" | "Samsung";
export type Condition = "brand-new" | "certified-pre-owned";
export type PurchaseType = "full" | "installment" | "trade-in";
export type CurrencyCode = "KES" | "UGX" | "RWF" | "ZMW" | "USD" | "MWK" | "TZS" | "ZIG";

/**
 * Full technical specification sheet, mirroring the fields Apple and Samsung
 * publish on their own product pages. Every value is a display-ready string so
 * the product page, the comparison tool and the AI concierge render the same
 * wording.
 */
export type ProductSpecs = {
  display: string;
  displayResolution: string;
  chip: string;
  ram?: string;
  camera: string;
  frontCamera: string;
  video: string;
  battery: string;
  charging: string;
  connectivity: string;
  sim: string;
  waterResistance: string;
  dimensions: string;
  weight: string;
  biometrics: string;
  os: string;
};

/** One official finish, with the studio image that belongs to that finish. */
export type ProductColor = {
  name: string;
  hex: string;
  image: string;
};

export type ProductVariant = {
  id: string;
  productId: string;
  sku: string;
  storage: string;
  color: string;
  colorHex: string;
  condition: Condition;
  priceUsdCents: number;
  stock: number;
};

export type Product = {
  id: string;
  slug: string;
  brand: Brand;
  name: string;
  family: string;
  shortDescription: string;
  description: string;
  image: string;
  gallery: string[];
  /** Every official finish, in the order the manufacturer lists them. */
  colors: ProductColor[];
  /** Finish name → studio image, so a colour click can never show the wrong device. */
  colorImages: Record<string, string>;
  video?: string;
  specs: ProductSpecs;
  highlights: string[];
  featured: boolean;
  newArrival: boolean;
  /** First day the device went on sale, ISO date. Drives the review-timeline guard. */
  releaseDate: string;
  createdAt: string;
};

export type CatalogProduct = Product & { variants: ProductVariant[] };

export type PaymentMethod = {
  id: string;
  name: string;
  instructions: string;
};

export type Country = {
  code: string;
  name: string;
  currency: CurrencyCode;
  flag: string;
  dialCode: string;
  cities: string[];
  paymentMethods: PaymentMethod[];
  deliveryEta: string;
  shippingUsdCents: number;
  customsNote: string;
};

export type ExchangeRates = Record<CurrencyCode, number>;

export type CartLineItem = {
  productId: string;
  variantId: string;
  quantity: number;
  purchaseType: PurchaseType;
  installment?: {
    depositPercent: number;
    months: number;
  };
  tradeIn?: {
    model: string;
    estimatedCreditUsdCents: number;
  };
};

export type OrderStatus =
  | "pending-contact"
  | "awaiting-payment"
  | "paid"
  | "shipped"
  | "delivered"
  | "cancelled";

export type OrderIntent = {
  id: string;
  reference: string;
  userId?: string | null;
  customerName: string;
  phone: string;
  email?: string | null;
  countryCode: string;
  city: string;
  address: string;
  currency: CurrencyCode;
  unitsPerUsd: number;
  subtotalUsdCents: number;
  shippingUsdCents: number;
  totalUsdCents: number;
  totalLocal: number;
  paymentMethod: string;
  purchaseType: PurchaseType;
  status: OrderStatus;
  notes?: string | null;
  trackingNote?: string | null;
  finalPaidAmount?: number | null;
  finalPaidCurrency?: CurrencyCode | null;
  reservationExpiresAt?: string | null;
  /** Promotion + bulk savings already deducted from the subtotal. */
  discountUsdCents?: number;
  discountDetails?: OrderDiscountDetails | null;
  createdAt: string;
};

export type OrderDiscountDetails = {
  listSubtotalUsdCents: number;
  promoSavingsUsdCents: number;
  bulkPercent: number | null;
  bulkDiscountUsdCents: number;
  /** Personal "lucky spin" bonus applied after the bulk tier. */
  bonusPercent?: number | null;
  bonusDiscountUsdCents?: number;
  promotions: Array<{ id: string; title: string; percent: number }>;
};

export type OrderItem = {
  id: string;
  orderId: string;
  productId?: string | null;
  variantId?: string | null;
  productSnapshot: {
    name: string;
    brand: Brand;
    image: string;
  };
  variantSnapshot: {
    storage: string;
    color: string;
    condition: Condition;
    sku: string;
  };
  quantity: number;
  unitPriceUsdCents: number;
  unitPriceLocal: number;
  purchaseType: PurchaseType;
  configuration?: Record<string, unknown> | null;
};

export type TradeInRequest = {
  id: string;
  reference: string;
  userId?: string | null;
  customerName: string;
  phone: string;
  countryCode: string;
  currentBrand: Brand;
  currentModel: string;
  storage: string;
  batteryHealth: number;
  screenCondition: string;
  bodyCondition: string;
  targetProductSlug?: string | null;
  estimateMinUsdCents: number;
  estimateMaxUsdCents: number;
  approvedValueUsdCents?: number | null;
  status: "submitted" | "reviewing" | "approved" | "declined" | "completed";
  adminNotes?: string | null;
  createdAt: string;
};

export type InstallmentApplication = {
  id: string;
  reference: string;
  userId?: string | null;
  customerName: string;
  phone: string;
  countryCode: string;
  productSlug: string;
  variantId: string;
  depositPercent: number;
  months: number;
  monthlyLocal: number;
  currency: CurrencyCode;
  status: "submitted" | "reviewing" | "approved" | "declined";
  adminNotes?: string | null;
  createdAt: string;
};

export type ChatThread = {
  id: string;
  userId?: string | null;
  visitorName?: string | null;
  subject: string;
  status: "open" | "pending" | "resolved";
  lastMessageAt: string;
  createdAt: string;
};

export type ChatMessage = {
  id: string;
  threadId: string;
  senderType: "user" | "admin" | "ai" | "system";
  senderId?: string | null;
  body: string;
  metadata?: Record<string, unknown> | null;
  readAt?: string | null;
  createdAt: string;
};

export type PriceAlert = {
  id: string;
  productId: string;
  variantId?: string | null;
  phone: string;
  email?: string | null;
  targetPriceUsdCents?: number | null;
  alertType: "price-drop" | "back-in-stock";
  status: "active" | "notified" | "cancelled";
  createdAt: string;
};

export type Review = {
  id: string;
  customerName: string;
  country: string;
  rating: number;
  title: string;
  body: string;
  productName?: string;
  city?: string;
  /** Matched to a delivered order. */
  verified: boolean;
  createdAt: string;
};