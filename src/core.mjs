// FiberTagih core: money math, split-bill shares, invoice intents.
// Zero dependencies. All amounts are integers (IDR rupiah / CKB shannons)
// so a share can never drift by a rounding cent.
import { createHash, randomBytes } from "node:crypto";

export const SHANNON_PER_CKB = 100_000_000n;
export const MAX_IDR = 100_000_000; // Rp100 jt guardrail per bill
export const MAX_PAYERS = 50;

export function assertIdr(value, field = "amountIdr") {
  if (!Number.isSafeInteger(value) || value <= 0 || value > MAX_IDR) {
    throw new RangeError(`${field} must be an integer 1..${MAX_IDR} rupiah`);
  }
  return value;
}

/** Split `totalIdr` into `payers` integer shares; remainder goes 1 rupiah
 *  at a time to the first shares, so sum(shares) === totalIdr always. */
export function splitBill(totalIdr, payers) {
  assertIdr(totalIdr, "totalIdr");
  if (!Number.isSafeInteger(payers) || payers < 1 || payers > MAX_PAYERS) {
    throw new RangeError(`payers must be an integer 1..${MAX_PAYERS}`);
  }
  const base = Math.floor(totalIdr / payers);
  const remainder = totalIdr - base * payers;
  return Array.from({ length: payers }, (_, i) => base + (i < remainder ? 1 : 0));
}

/** Convert rupiah to shannons at an explicit, caller-supplied rate.
 *  Rate is never fetched silently: the merchant sees and confirms it. */
export function idrToShannon(idr, idrPerCkb) {
  assertIdr(idr);
  if (!Number.isFinite(idrPerCkb) || idrPerCkb <= 0) {
    throw new RangeError("idrPerCkb must be a positive number");
  }
  // ceil so the merchant is never underpaid by conversion rounding
  const shannon = BigInt(Math.ceil((idr / idrPerCkb) * Number(SHANNON_PER_CKB)));
  if (shannon <= 0n) throw new RangeError("amount converts to zero shannons");
  return shannon;
}

export const toRpcHex = (n) => "0x" + BigInt(n).toString(16);

/** A Fiber invoice intent: the preimage stays server-side, only its
 *  SHA-256 payment hash is published — same commitment shape Fiber
 *  invoices use (payment hash derived from a random preimage). */
export function createInvoiceIntent({ merchant, label, amountIdr, idrPerCkb, ttlSeconds = 900, now = Date.now() }) {
  if (typeof merchant !== "string" || !merchant.trim() || merchant.length > 80) {
    throw new TypeError("merchant is required (max 80 chars)");
  }
  if (typeof label !== "string" || label.length > 120) {
    throw new TypeError("label must be a string (max 120 chars)");
  }
  if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 60 || ttlSeconds > 86_400) {
    throw new RangeError("ttlSeconds must be 60..86400");
  }
  const amountShannon = idrToShannon(amountIdr, idrPerCkb);
  const preimage = randomBytes(32);
  const paymentHash = "0x" + createHash("sha256").update(preimage).digest("hex");
  return {
    id: randomBytes(8).toString("hex"),
    merchant: merchant.trim(),
    label: label.trim(),
    amountIdr,
    idrPerCkb,
    amountShannon: amountShannon.toString(),
    amountRpcHex: toRpcHex(amountShannon),
    currency: "Fibt", // Fiber testnet currency code
    paymentHash,
    // preimage is returned once to the server layer for storage; the API
    // strips it before responding (see server.mjs publicIntent()).
    preimage: "0x" + preimage.toString("hex"),
    status: "Open", // Fiber invoice states: Open -> Received -> Paid | Cancelled | Expired
    createdAt: now,
    expiresAt: now + ttlSeconds * 1000,
    fiberInvoiceAddress: null, // filled only by a real fnn new_invoice call
    settlement: "unsettled",
  };
}

const TRANSITIONS = {
  Open: ["Received", "Paid", "Cancelled", "Expired"],
  Received: ["Paid", "Expired"],
  Paid: [],
  Cancelled: [],
  Expired: [],
};

export function transition(intent, next, now = Date.now()) {
  if (intent.status === "Open" && now > intent.expiresAt && next !== "Expired") {
    intent.status = "Expired";
    throw new Error(`invoice ${intent.id} expired before ${next}`);
  }
  if (!TRANSITIONS[intent.status]?.includes(next)) {
    throw new Error(`illegal invoice transition ${intent.status} -> ${next}`);
  }
  intent.status = next;
  if (next === "Paid") intent.settlement = "paid";
  return intent;
}

/** Verify a revealed preimage against the published payment hash.
 *  This is the receipt check: whoever reveals the preimage proves payment. */
export function verifyPreimage(intent, preimageHex) {
  if (typeof preimageHex !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(preimageHex)) return false;
  const hash = "0x" + createHash("sha256").update(Buffer.from(preimageHex.slice(2), "hex")).digest("hex");
  return hash === intent.paymentHash;
}

export function billProgress(intents) {
  const totalIdr = intents.reduce((s, i) => s + i.amountIdr, 0);
  const paidIdr = intents.filter((i) => i.status === "Paid").reduce((s, i) => s + i.amountIdr, 0);
  return {
    totalIdr,
    paidIdr,
    remainingIdr: totalIdr - paidIdr,
    paidCount: intents.filter((i) => i.status === "Paid").length,
    payerCount: intents.length,
    complete: intents.length > 0 && paidIdr === totalIdr,
  };
}

export const formatIdr = (n) => "Rp" + n.toLocaleString("id-ID");
