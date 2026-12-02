const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Cryptographically random, human-readable reference. The prefix plus 8 random
 * characters from a 32-symbol alphabet gives ~40 bits of entropy, and the
 * database enforces uniqueness on the column.
 */
export function createReference(prefix: "ORD" | "TRD" | "INS" | "CHT" = "ORD", now = new Date()) {
  const date = `${now.getUTCFullYear().toString().slice(2)}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join("");
  return `MTS-${prefix}-${date}-${suffix}`;
}

export function isValidReference(value: string) {
  return /^MTS-(ORD|TRD|INS|CHT)-\d{4}-[A-HJ-NP-Z2-9]{8}$/.test(value);
}

export function normalizePhone(input: string, dialCode: string) {
  const digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("0")) return `${dialCode}${digits.slice(1)}`;
  if (digits.startsWith("254") || digits.startsWith(dialCode.replace("+", ""))) return `+${digits}`;
  return `${dialCode}${digits}`;
}
