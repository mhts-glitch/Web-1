import { describe, expect, it } from "vitest";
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
