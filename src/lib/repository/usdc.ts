import "server-only";
import { logPaymentEvent } from "./payments";
import { timingSafeEqual } from "node:crypto";
import { createPublicClient, http } from "viem";
import { base, baseSepolia } from "viem/chains";
import { getSupabaseAdminClient } from "../supabase/admin";
import { hashToken, newGuestToken } from "../live-chat-shared";
import { checkUsdcPayment } from "../usdc-check";
import { isEvmAddress, isTxHash, unitsToUsd, USDC_NETWORKS, type UsdcNetwork } from "../usdc-shared";

/**
 * Our USDC receiving wallet. Real payments: USDC_RECEIVING_ADDRESS (on Base).
 * Test payments: USDC_TEST_RECEIVING_ADDRESS, or the same address (on Base Sepolia).
 */
export function getReceivingAddress({ test = false }: { test?: boolean } = {}): `0x${string}` | null {
  const value = (test ? process.env.USDC_TEST_RECEIVING_ADDRESS?.trim() || process.env.USDC_RECEIVING_ADDRESS : process.env.USDC_RECEIVING_ADDRESS)?.trim();
  return isEvmAddress(value) ? value : null;
}

/** The USDC option is offered only once the wallet and the database are set up. */
export function isUsdcConfigured({ test = false }: { test?: boolean } = {}) {
  return Boolean(getReceivingAddress({ test }) && getSupabaseAdminClient());
}

function chainClient(network: UsdcNetwork) {
  return network === "base-sepolia"
    ? createPublicClient({ chain: baseSepolia, transport: http(process.env.BASE_SEPOLIA_RPC_URL || undefined) })
    : createPublicClient({ chain: base, transport: http(process.env.BASE_RPC_URL || undefined) });
}

type PaymentRow = {
  id: string;
  order_id: string;
  reference: string;
  token_hash: string;
  expected_units: string;
  receiving_address: string;
  network: UsdcNetwork;
  test: boolean;
  payer_address: string | null;
  payer_registered_at: string | null;
  tx_hash: string | null;
  status: "awaiting" | "submitted" | "confirmed";
};

export type UsdcPaymentDetails = {
  to: `0x${string}`;
  token: `0x${string}`;
  chainId: number;
  network: UsdcNetwork;
  test: boolean;
  amountUnits: string;
  amountUsd: number;
  status: PaymentRow["status"];
  txHash: string | null;
};

function details(row: PaymentRow): UsdcPaymentDetails {
  return {
    to: row.receiving_address as `0x${string}`,
    token: USDC_NETWORKS[row.network].token,
    chainId: USDC_NETWORKS[row.network].chainId,
    network: row.network,
    test: row.test,
    amountUnits: String(row.expected_units),
    amountUsd: unitsToUsd(BigInt(row.expected_units)),
    status: row.status,
    txHash: row.tx_hash
  };
}

/** Called when an order chooses USDC. Returns the secret the buyer's browser needs to pay it. */
export async function createUsdcPayment(input: { orderId: string; reference: string; expectedUnits: bigint; test?: boolean }) {
  const admin = getSupabaseAdminClient();
  const test = Boolean(input.test);
  const to = getReceivingAddress({ test });
  if (!admin || !to) throw new Error("USDC payments are not configured");
  const token = newGuestToken();
  const { error } = await admin.from("usdc_payments").insert({
    order_id: input.orderId,
    reference: input.reference,
    token_hash: hashToken(token),
    expected_units: input.expectedUnits.toString(),
    receiving_address: to,
    network: test ? "base-sepolia" : "base",
    test
  });
  if (error) throw new Error(`usdc_payments insert failed: ${error.message}`);
  return token;
}

async function loadAuthorized(reference: string, token: string): Promise<PaymentRow | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const { data } = await admin.from("usdc_payments").select("*").eq("reference", reference).maybeSingle();
  const row = data as PaymentRow | null;
  if (!row) return null;
  const a = Buffer.from(row.token_hash, "hex");
  const b = Buffer.from(hashToken(token), "hex");
  return a.length === b.length && timingSafeEqual(a, b) ? row : null;
}

/** Payment details for an order, for the buyer who holds its secret. */
export async function getUsdcPayment(reference: string, token: string) {
  const row = await loadAuthorized(reference, token);
  return row ? details(row) : null;
}

/**
 * Records the wallet the buyer is about to pay from, just before they send.
 * Only a transfer from this wallet, mined after this moment, can pay the order.
 */
export async function registerPayer(reference: string, token: string, payer: string) {
  if (!isEvmAddress(payer)) return { ok: false as const, error: "Invalid wallet address." };
  const row = await loadAuthorized(reference, token);
  if (!row) return { ok: false as const, error: "Payment not found." };
  if (row.status === "confirmed") return { ok: true as const, payment: details(row) };
  if (row.status === "submitted" && row.payer_address?.toLowerCase() !== payer.toLowerCase()) {
    return { ok: false as const, error: "A payment from another wallet is already being checked for this order." };
  }
  // Same wallet again (a retry): keep the first start time, so a payment
  // already on its way is never judged "sent before the payment started".
  if (row.payer_address?.toLowerCase() === payer.toLowerCase() && row.payer_registered_at) {
    return { ok: true as const, payment: details(row) };
  }
  const admin = getSupabaseAdminClient()!;
  const { error } = await admin
    .from("usdc_payments")
    .update({ payer_address: payer.toLowerCase(), payer_registered_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", row.id)
    .neq("status", "confirmed");
  if (error) return { ok: false as const, error: "Could not start the payment. Please try again." };
  return { ok: true as const, payment: details({ ...row, payer_address: payer.toLowerCase() }) };
}

export type VerifyOutcome =
  | { state: "confirmed"; payment: UsdcPaymentDetails }
  | { state: "pending"; reason: string }
  | { state: "rejected"; reason: string }
  | { state: "not-found" };

/** Checks a transaction on Base and, if it pays the order, marks the order paid. */
export async function verifyUsdcPayment(reference: string, token: string, txHash: string): Promise<VerifyOutcome> {
  if (!isTxHash(txHash)) return { state: "rejected", reason: "That is not a valid transaction ID." };
  const row = await loadAuthorized(reference, token);
  if (!row) return { state: "not-found" };
  if (row.status === "confirmed") {
    return row.tx_hash?.toLowerCase() === txHash.toLowerCase()
      ? { state: "confirmed", payment: details(row) }
      : { state: "rejected", reason: "This order is already paid." };
  }
  if (!row.payer_address || !row.payer_registered_at) return { state: "rejected", reason: "Start the payment from the checkout first." };

  const admin = getSupabaseAdminClient()!;
  const hash = txHash.toLowerCase() as `0x${string}`;

  // A transaction that already paid another order can never pay this one.
  const { data: used } = await admin.from("usdc_payments").select("reference").eq("tx_hash", hash).maybeSingle();
  if (used && (used as { reference: string }).reference !== reference) {
    return { state: "rejected", reason: "This payment has already been used for another order." };
  }

  const network = USDC_NETWORKS[row.network];
  const client = chainClient(row.network);
  let receipt;
  try {
    receipt = await client.getTransactionReceipt({ hash });
  } catch {
    // Not mined yet (or the node has not seen it): the browser checks again shortly.
    await admin.from("usdc_payments").update({ status: "submitted", tx_hash: hash, updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "awaiting");
    return { state: "pending", reason: "Waiting for the blockchain to include the payment." };
  }
  const [latestBlock, block] = await Promise.all([client.getBlockNumber(), client.getBlock({ blockNumber: receipt.blockNumber })]);

  const result = checkUsdcPayment({
    receipt: { status: receipt.status, blockNumber: receipt.blockNumber, logs: receipt.logs },
    latestBlock,
    blockTimestamp: block.timestamp,
    merchant: row.receiving_address,
    payer: row.payer_address,
    registeredAt: Math.floor(new Date(row.payer_registered_at).getTime() / 1000),
    expectedUnits: BigInt(row.expected_units),
    token: network.token
  });

  if (result.state === "rejected") {
    await logPaymentEvent({ reference, method: "usdc", stage: "verify", outcome: "failed", reason: result.reason, test: row.test });
    // Free the order to be paid by a correct transaction.
    await admin.from("usdc_payments").update({ status: "awaiting", tx_hash: null, updated_at: new Date().toISOString() }).eq("id", row.id).neq("status", "confirmed");
    return result;
  }
  if (result.state === "pending") {
    await admin.from("usdc_payments").update({ status: "submitted", tx_hash: hash, updated_at: new Date().toISOString() }).eq("id", row.id).neq("status", "confirmed");
    return result;
  }

  const now = new Date().toISOString();
  const { error } = await admin
    .from("usdc_payments")
    .update({
      status: "confirmed",
      tx_hash: hash,
      paid_units: result.paidUnits.toString(),
      block_number: Number(receipt.blockNumber),
      confirmed_at: now,
      updated_at: now
    })
    .eq("id", row.id)
    .neq("status", "confirmed");
  if (error) {
    // The unique index on tx_hash refuses a transaction already used elsewhere.
    return { state: "rejected", reason: "This payment has already been used for another order." };
  }

  const paidUsd = unitsToUsd(result.paidUnits);
  await admin
    .from("order_intents")
    .update({
      status: "paid",
      final_paid_amount: paidUsd,
      final_paid_currency: "USD",
      tracking_note: `${row.test ? "TEST payment (no real money): " : ""}Paid ${paidUsd.toFixed(2)} USDC on ${network.label}. Transaction: ${network.explorerTx}${hash}`,
      updated_at: now
    })
    .eq("id", row.order_id);
  // The order_status_audit trigger records the change to "paid" in order_status_history.
  await logPaymentEvent({ reference, method: "usdc", stage: "paid", outcome: "succeeded", provider: network.label, test: row.test });

  return { state: "confirmed", payment: details({ ...row, status: "confirmed", tx_hash: hash }) };
}
