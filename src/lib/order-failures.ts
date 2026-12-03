/**
 * Turns a failed order write into a message that is safe to show the customer
 * and a code that is precise enough to act on from the logs.
 *
 * Raw database errors never reach the browser — they name tables, columns and
 * policies. The customer is told what they can do next; the operator gets the
 * code plus the original text in the function logs.
 */

export type OrderFailureCode =
  | "variant_unavailable"
  | "db_schema_missing"
  | "db_reference_missing"
  | "db_permission_denied"
  | "db_auth_failed"
  | "db_conflict"
  | "db_unavailable"
  | "unknown";

export type OrderFailure = {
  code: OrderFailureCode;
  /** Safe to render to the customer. */
  message: string;
  /** Safe to log; never rendered. */
  detail: string;
};

const MESSAGES: Record<OrderFailureCode, string> = {
  variant_unavailable: "That configuration is no longer available. Please refresh the page and choose another option.",
  db_schema_missing:
    "Our reservation system is not fully set up yet. Please send this order to us on WhatsApp — our team has been notified.",
  db_reference_missing:
    "We could not save your order because of a store configuration issue. Please send it to us on WhatsApp — our team has been notified.",
  db_permission_denied:
    "We could not save your order because of a permissions issue on our side. Please send it to us on WhatsApp — our team has been notified.",
  db_auth_failed:
    "We could not save your order because of a sign-in issue on our side. Please send it to us on WhatsApp — our team has been notified.",
  db_conflict: "We could not save your order because of a data conflict. Please try again, or send it to us on WhatsApp.",
  db_unavailable:
    "We could not reach our order system just now. Please try again in a moment, or send your order on WhatsApp.",
  unknown: "We could not save your order intent. Please try again or contact us on WhatsApp."
};

function readCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
    if (typeof code === "number") return String(code);
  }
  return "";
}

function readText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message?: unknown }).message ?? "");
  return String(error ?? "");
}

const SCHEMA_CODES = new Set(["42P01", "42P03", "42703", "PGRST202", "PGRST205"]);
const REFERENCE_CODES = new Set(["23503"]);
const PERMISSION_CODES = new Set(["42501", "PGRST301"]);
const AUTH_CODES = new Set(["401", "403", "PGRST300", "PGRST302"]);
const CONFLICT_CODES = new Set(["23502", "23505", "23514", "22003", "22P02"]);

export function classifyOrderFailure(error: unknown): OrderFailure {
  const code = readCode(error);
  const text = readText(error);
  const haystack = `${code} ${text}`.toLowerCase();
  const detail = (code ? `${code}: ${text}` : text).slice(0, 500) || "unknown error";

  let failure: OrderFailureCode = "unknown";
  if (text.includes("is no longer available")) failure = "variant_unavailable";
  else if (SCHEMA_CODES.has(code) || /does not exist|could not find the table|schema cache|undefined table/.test(haystack))
    failure = "db_schema_missing";
  else if (REFERENCE_CODES.has(code) || /foreign key/.test(haystack)) failure = "db_reference_missing";
  else if (PERMISSION_CODES.has(code) || /row-level security|row level security|permission denied|insufficient privilege/.test(haystack))
    failure = "db_permission_denied";
  else if (AUTH_CODES.has(code) || /invalid api key|invalid jwt|jwt expired|unauthorized|forbidden/.test(haystack))
    failure = "db_auth_failed";
  else if (CONFLICT_CODES.has(code) || /violates .*constraint|duplicate key|invalid input syntax|numeric field overflow/.test(haystack))
    failure = "db_conflict";
  else if (/fetch failed|failed to fetch|econnrefused|econnreset|etimedout|enotfound|socket hang up|network|timed out|timeout|aborted/.test(haystack))
    failure = "db_unavailable";

  return { code: failure, message: MESSAGES[failure], detail };
}

/** HTTP status that matches the failure: the customer's input is the only client error. */
export function orderFailureStatus(code: OrderFailureCode): number {
  if (code === "variant_unavailable") return 409;
  if (code === "db_unavailable") return 503;
  return 500;
}
