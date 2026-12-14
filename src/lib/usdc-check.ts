import { USDC_TOKEN_ADDRESS } from "./usdc-shared";

/** keccak256("Transfer(address,address,uint256)") */
export const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

/** Blocks that must follow the payment's block before it counts (~2 s each on Base). */
export const REQUIRED_CONFIRMATIONS = 3n;

/** Allowed clock difference between our server and the chain, in seconds. */
const CLOCK_SKEW_SECONDS = 120;

export type ReceiptLog = { address: string; topics: readonly string[]; data: string };

export type PaymentCheckInput = {
  receipt: { status: "success" | "reverted"; blockNumber: bigint; logs: readonly ReceiptLog[] };
  latestBlock: bigint;
  blockTimestamp: bigint;
  /** Our receiving wallet. */
  merchant: string;
  /** The buyer's wallet, registered before they paid. */
  payer: string;
  /** When the buyer registered that wallet for this order (unix seconds). */
  registeredAt: number;
  expectedUnits: bigint;
  /** USDC contract on the payment's network (defaults to Base mainnet). */
  token?: string;
};

export type PaymentCheckResult =
  | { state: "confirmed"; paidUnits: bigint }
  | { state: "pending"; reason: string }
  | { state: "rejected"; reason: string };

const topicAddress = (topic: string | undefined) => (topic ? `0x${topic.slice(-40)}`.toLowerCase() : "");

/**
 * Decides whether a mined transaction pays an order. Pure, so every rule is
 * tested: only genuine USDC on Base counts, it must go from the wallet the
 * buyer registered to our wallet, cover the full amount, be sent after the
 * buyer registered (so nobody can claim a payment they saw on the chain),
 * and be buried under a few blocks.
 */
export function checkUsdcPayment(input: PaymentCheckInput): PaymentCheckResult {
  if (input.receipt.status !== "success") return { state: "rejected", reason: "The transaction failed on the blockchain." };

  const merchant = input.merchant.toLowerCase();
  const payer = input.payer.toLowerCase();
  const token = (input.token ?? USDC_TOKEN_ADDRESS).toLowerCase();
  let paid = 0n;
  let toUs = 0n;
  for (const log of input.receipt.logs) {
    if (log.address.toLowerCase() !== token) continue; // look-alike tokens are ignored
    if (log.topics[0]?.toLowerCase() !== TRANSFER_TOPIC) continue;
    if (topicAddress(log.topics[2]) !== merchant) continue;
    const value = BigInt(log.data === "0x" ? 0 : log.data);
    toUs += value;
    if (topicAddress(log.topics[1]) === payer) paid += value;
  }

  if (toUs === 0n) return { state: "rejected", reason: "This transaction does not send USDC to MAHANDI on this network." };
  if (paid === 0n) return { state: "rejected", reason: "This payment came from a different wallet than the one used for this order." };
  if (Number(input.blockTimestamp) + CLOCK_SKEW_SECONDS < input.registeredAt) {
    return { state: "rejected", reason: "This payment was sent before this order's payment started." };
  }
  if (paid < input.expectedUnits) return { state: "rejected", reason: "The amount received is less than the order total." };
  if (input.latestBlock - input.receipt.blockNumber + 1n < REQUIRED_CONFIRMATIONS) {
    return { state: "pending", reason: "Waiting for the payment to be final." };
  }
  return { state: "confirmed", paidUnits: paid };
}
