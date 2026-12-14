import { describe, expect, it, vi } from "vitest";
import { checkUsdcPayment, TRANSFER_TOPIC, type PaymentCheckInput } from "./usdc-check";
import { encodeUsdcTransfer, unitsToUsd, usdToUnits, usdcRegionAllowed, USDC_TOKEN_ADDRESS } from "./usdc-shared";

const MERCHANT = "0x1111111111111111111111111111111111111111";
const PAYER = "0x2222222222222222222222222222222222222222";
const STRANGER = "0x3333333333333333333333333333333333333333";
const pad = (address: string) => `0x${address.slice(2).toLowerCase().padStart(64, "0")}`;
const amount = (units: bigint) => `0x${units.toString(16).padStart(64, "0")}`;

function transfer(from: string, to: string, units: bigint, token: string = USDC_TOKEN_ADDRESS) {
  return { address: token, topics: [TRANSFER_TOPIC, pad(from), pad(to)], data: amount(units) };
}

function input(overrides: Partial<PaymentCheckInput> = {}): PaymentCheckInput {
  return {
    receipt: { status: "success", blockNumber: 100n, logs: [transfer(PAYER, MERCHANT, usdToUnits(2239.3))] },
    latestBlock: 105n,
    blockTimestamp: 1_800_000_100n,
    merchant: MERCHANT,
    payer: PAYER,
    registeredAt: 1_800_000_000,
    expectedUnits: usdToUnits(2239.3),
    ...overrides
  };
}

describe("USDC amounts", () => {
  it("converts dollars to 6-decimal units without float drift", () => {
    expect(usdToUnits(2239.3)).toBe(2_239_300_000n);
    expect(usdToUnits(0.1 + 0.2)).toBe(300_000n);
    expect(unitsToUsd(2_239_300_000n)).toBe(2239.3);
  });

  it("encodes an ERC-20 transfer", () => {
    expect(encodeUsdcTransfer(MERCHANT, 1_000_000n)).toBe(
      `0xa9059cbb${"0".repeat(24)}${MERCHANT.slice(2)}${(1_000_000).toString(16).padStart(64, "0")}`
    );
  });
});

describe("who sees USDC", () => {
  it("offers it to US and European visitors on USD pricing only", () => {
    expect(usdcRegionAllowed({ ipCountry: "US", currency: "USD" })).toBe(true);
    expect(usdcRegionAllowed({ ipCountry: "de", currency: "USD" })).toBe(true);
    expect(usdcRegionAllowed({ ipCountry: "GB", currency: "USD" })).toBe(true);
    expect(usdcRegionAllowed({ ipCountry: "KE", currency: "USD" })).toBe(false);
    expect(usdcRegionAllowed({ ipCountry: "AE", currency: "USD" })).toBe(false);
    expect(usdcRegionAllowed({ ipCountry: "US", currency: "KES" })).toBe(false);
    expect(usdcRegionAllowed({ ipCountry: null, currency: "USD" })).toBe(false);
  });
});

describe("checkUsdcPayment", () => {
  it("confirms a full payment from the registered wallet", () => {
    expect(checkUsdcPayment(input())).toEqual({ state: "confirmed", paidUnits: 2_239_300_000n });
  });

  it("waits until the payment is a few blocks deep", () => {
    expect(checkUsdcPayment(input({ latestBlock: 100n })).state).toBe("pending");
  });

  it("rejects a failed transaction", () => {
    expect(checkUsdcPayment(input({ receipt: { ...input().receipt, status: "reverted" } })).state).toBe("rejected");
  });

  it("rejects a look-alike token", () => {
    const fake = transfer(PAYER, MERCHANT, usdToUnits(2239.3), "0x4444444444444444444444444444444444444444");
    expect(checkUsdcPayment(input({ receipt: { ...input().receipt, logs: [fake] } })).state).toBe("rejected");
  });

  it("rejects USDC sent somewhere else", () => {
    const elsewhere = transfer(PAYER, STRANGER, usdToUnits(2239.3));
    expect(checkUsdcPayment(input({ receipt: { ...input().receipt, logs: [elsewhere] } })).state).toBe("rejected");
  });

  it("rejects someone else's payment claimed for this order", () => {
    const theirs = transfer(STRANGER, MERCHANT, usdToUnits(2239.3));
    expect(checkUsdcPayment(input({ receipt: { ...input().receipt, logs: [theirs] } }))).toMatchObject({
      state: "rejected",
      reason: expect.stringContaining("different wallet")
    });
  });

  it("rejects a payment made before this order's payment started", () => {
    expect(checkUsdcPayment(input({ blockTimestamp: 1_799_999_000n }))).toMatchObject({ state: "rejected" });
  });

  it("rejects an underpayment", () => {
    const short = transfer(PAYER, MERCHANT, usdToUnits(2239.29));
    expect(checkUsdcPayment(input({ receipt: { ...input().receipt, logs: [short] } }))).toMatchObject({
      state: "rejected",
      reason: expect.stringContaining("less than")
    });
  });

  it("accepts a payment split across two transfers in one transaction", () => {
    const logs = [transfer(PAYER, MERCHANT, usdToUnits(2000)), transfer(PAYER, MERCHANT, usdToUnits(239.3))];
    expect(checkUsdcPayment(input({ receipt: { ...input().receipt, logs } })).state).toBe("confirmed");
  });

  it("matches addresses regardless of letter case", () => {
    expect(checkUsdcPayment(input({ merchant: MERCHANT.toUpperCase().replace("0X", "0x"), payer: PAYER })).state).toBe("confirmed");
  });
});

describe("online payment helpers", () => {
  it("uses the local total for USD orders and the USD equivalent otherwise", async () => {
    const { orderUsdAmount } = await import("./usdc-shared");
    expect(orderUsdAmount({ currency: "USD", totalLocal: 1299, totalUsdCents: 129900 })).toBe(1299);
    expect(orderUsdAmount({ currency: "KES", totalLocal: 168000, totalUsdCents: 129900 })).toBe(1299);
  });

  it("knows which method names pay online", async () => {
    const { isOnlineMethod, CARD_METHOD_NAME, USDC_METHOD_NAME } = await import("./usdc-shared");
    expect(isOnlineMethod(CARD_METHOD_NAME)).toBe(true);
    expect(isOnlineMethod(USDC_METHOD_NAME)).toBe(true);
    expect(isOnlineMethod("M-Pesa")).toBe(false);
  });

  it("rejects mainnet USDC when the payment is on the test network", async () => {
    const { checkUsdcPayment, TRANSFER_TOPIC } = await import("./usdc-check");
    const { USDC_NETWORKS, USDC_TOKEN_ADDRESS } = await import("./usdc-shared");
    const merchant = "0x1111111111111111111111111111111111111111";
    const payer = "0x2222222222222222222222222222222222222222";
    const pad = (address: string) => `0x${address.slice(2).padStart(64, "0")}` as `0x${string}`;
    const log = (address: string) => ({
      address: address as `0x${string}`,
      topics: [TRANSFER_TOPIC, pad(payer), pad(merchant)] as [`0x${string}`, ...`0x${string}`[]],
      data: `0x${(1_000_000n).toString(16).padStart(64, "0")}` as `0x${string}`
    });
    const base = {
      latestBlock: 110n,
      blockTimestamp: 2000n,
      merchant: merchant as `0x${string}`,
      payer: payer as `0x${string}`,
      registeredAt: 1990,
      expectedUnits: 1_000_000n,
      token: USDC_NETWORKS["base-sepolia"].token
    };
    expect(checkUsdcPayment({ ...base, receipt: { status: "success", blockNumber: 100n, logs: [log(USDC_TOKEN_ADDRESS)] } }).state).toBe("rejected");
    expect(checkUsdcPayment({ ...base, receipt: { status: "success", blockNumber: 100n, logs: [log(USDC_NETWORKS["base-sepolia"].token)] } }).state).toBe("confirmed");
  });
});

describe("Paystack webhook signature", () => {
  it("accepts only bodies signed with our secret key", async () => {
    vi.doMock("server-only", () => ({}));
    process.env.PAYSTACK_SECRET_KEY = "sk_live_example";
    process.env.PAYSTACK_TEST_SECRET_KEY = "sk_test_example";
    const { createHmac } = await import("node:crypto");
    const { verifyWebhookSignature } = await import("./repository/card");
    const body = JSON.stringify({ event: "charge.success", data: { reference: "MTS-ORD-2026-ABCDEFGH-1A2B3C" } });
    const sign = (key: string) => createHmac("sha512", key).update(body).digest("hex");
    expect(verifyWebhookSignature(body, sign("sk_live_example"))).toEqual({ test: false });
    expect(verifyWebhookSignature(body, sign("sk_test_example"))).toEqual({ test: true });
    expect(verifyWebhookSignature(body, sign("sk_live_wrong"))).toBeNull();
    expect(verifyWebhookSignature(`${body} `, sign("sk_live_example"))).toBeNull();
    expect(verifyWebhookSignature(body, null)).toBeNull();
  });
});
