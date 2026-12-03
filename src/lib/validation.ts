import { z } from "zod";
import { COUNTRIES } from "./constants";

const countryCodes = COUNTRIES.map((country) => country.code) as [string, ...string[]];

export const contactSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(80),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a reachable phone number")
    .max(20)
    .regex(/^[+\d][\d\s-]{6,}$/, "Use digits, spaces, or a leading +"),
  email: z.union([z.string().trim().email("Enter a valid email"), z.literal("")]).optional(),
  countryCode: z.enum(countryCodes),
  city: z.string().trim().min(2, "Enter your city").max(60),
  address: z.string().trim().max(160).optional().default("")
});

export const orderItemSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(5),
  purchaseType: z.enum(["full", "installment", "trade-in"]),
  installment: z
    .object({
      depositPercent: z.number().int().min(10).max(90),
      months: z.number().int().min(3).max(24)
    })
    .optional(),
  tradeIn: z
    .object({
      model: z.string().min(1),
      estimatedCreditUsdCents: z.number().int().min(0)
    })
    .optional()
});

export const createOrderSchema = contactSchema.extend({
  items: z.array(orderItemSchema).min(1, "Your bag is empty").max(10),
  paymentMethod: z.string().min(1, "Select a payment method"),
  notes: z.string().trim().max(500).optional().default("")
});

export const tradeInSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(20),
  countryCode: z.enum(countryCodes),
  currentBrand: z.enum(["Apple", "Samsung"]),
  currentModel: z.string().trim().min(2).max(80),
  storage: z.string().trim().min(1).max(20),
  batteryHealth: z.number().int().min(50).max(100),
  screenCondition: z.enum(["excellent", "good", "fair", "poor"]),
  bodyCondition: z.enum(["excellent", "good", "fair", "poor"]),
  targetProductSlug: z.string().optional().default("")
});

export const installmentSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(20),
  countryCode: z.enum(countryCodes),
  productSlug: z.string().min(1),
  variantId: z.string().min(1),
  depositPercent: z.number().int().min(10).max(90),
  months: z.number().int().min(3).max(24)
});

export const inquirySchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(20),
  email: z.union([z.string().trim().email(), z.literal("")]).optional(),
  subject: z.string().trim().min(3).max(120),
  message: z.string().trim().min(10, "Tell us a little more").max(2000)
});

export const alertSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional(),
  phone: z.string().trim().min(7).max(20),
  email: z.union([z.string().trim().email(), z.literal("")]).optional(),
  alertType: z.enum(["price-drop", "back-in-stock"]),
  targetPriceUsdCents: z.number().int().positive().optional()
});

export const reviewSchema = z.object({
  customerName: z.string().trim().min(2).max(60),
  country: z.string().trim().min(2).max(60),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(90),
  body: z.string().trim().min(20).max(1200),
  productName: z.string().trim().max(90).optional(),
  orderReference: z.string().trim().max(40).optional(),
  email: z.string().trim().email().max(120).optional().or(z.literal("")),
  city: z.string().trim().max(60).optional()
});

export const adminStatusSchema = z.object({
  id: z.string().min(1),
  status: z.string().min(1),
  note: z.string().max(500).optional()
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type TradeInInput = z.infer<typeof tradeInSchema>;
export type InstallmentInput = z.infer<typeof installmentSchema>;
export type AlertInput = z.infer<typeof alertSchema>;
export type ReviewInput = z.infer<typeof reviewSchema>;