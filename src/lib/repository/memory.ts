import type {
  ChatMessage,
  ChatThread,
  InstallmentApplication,
  OrderIntent,
  OrderItem,
  PriceAlert,
  TradeInRequest
} from "../types";

type MemoryStore = {
  orders: Map<string, OrderIntent>;
  orderItems: Map<string, OrderItem[]>;
  tradeIns: Map<string, TradeInRequest>;
  installments: Map<string, InstallmentApplication>;
  alerts: Map<string, PriceAlert>;
  threads: Map<string, ChatThread>;
  messages: Map<string, ChatMessage[]>;
};

const globalForStore = globalThis as unknown as { __mahandiStore?: MemoryStore };

export const memory: MemoryStore =
  globalForStore.__mahandiStore ??
  (globalForStore.__mahandiStore = {
    orders: new Map(),
    orderItems: new Map(),
    tradeIns: new Map(),
    installments: new Map(),
    alerts: new Map(),
    threads: new Map(),
    messages: new Map()
  });
