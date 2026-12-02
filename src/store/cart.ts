"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLineItem, PurchaseType } from "@/lib/types";

type CartState = {
  items: CartLineItem[];
  hydrated: boolean;
  add: (item: CartLineItem) => void;
  remove: (variantId: string) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  setPurchaseType: (variantId: string, purchaseType: PurchaseType) => void;
  setInstallment: (variantId: string, depositPercent: number, months: number) => void;
  setTradeIn: (variantId: string, model: string, estimatedCreditUsdCents: number) => void;
  clear: () => void;
  count: () => number;
};

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      hydrated: false,
      add: (item) =>
        set((state) => {
          const existing = state.items.find((line) => line.variantId === item.variantId);
          if (existing) {
            return {
              items: state.items.map((line) =>
                line.variantId === item.variantId
                  ? { ...line, quantity: Math.min(5, line.quantity + item.quantity) }
                  : line
              )
            };
          }
          return { items: [...state.items, item] };
        }),
      remove: (variantId) => set((state) => ({ items: state.items.filter((line) => line.variantId !== variantId) })),
      setQuantity: (variantId, quantity) =>
        set((state) => ({
          items: state.items.map((line) =>
            line.variantId === variantId ? { ...line, quantity: Math.max(1, Math.min(5, quantity)) } : line
          )
        })),
      setPurchaseType: (variantId, purchaseType) =>
        set((state) => ({
          items: state.items.map((line) =>
            line.variantId === variantId
              ? {
                  ...line,
                  purchaseType,
                  installment: purchaseType === "installment" ? line.installment ?? { depositPercent: 40, months: 6 } : undefined,
                  tradeIn: purchaseType === "trade-in" ? line.tradeIn ?? { model: "", estimatedCreditUsdCents: 0 } : undefined
                }
              : line
          )
        })),
      setInstallment: (variantId, depositPercent, months) =>
        set((state) => ({
          items: state.items.map((line) =>
            line.variantId === variantId ? { ...line, installment: { depositPercent, months } } : line
          )
        })),
      setTradeIn: (variantId, model, estimatedCreditUsdCents) =>
        set((state) => ({
          items: state.items.map((line) =>
            line.variantId === variantId ? { ...line, tradeIn: { model, estimatedCreditUsdCents } } : line
          )
        })),
      clear: () => set({ items: [] }),
      count: () => get().items.reduce((total, line) => total + line.quantity, 0)
    }),
    {
      name: "mts-cart-v1",
      partialize: (state) => ({ items: state.items }) as Partial<CartState>,
      onRehydrateStorage: () => () => {
        useCartStore.setState({ hydrated: true });
      }
    }
  )
);