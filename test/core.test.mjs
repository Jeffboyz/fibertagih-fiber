import { test } from "node:test";
import assert from "node:assert/strict";
import { splitBill, idrToShannon, createInvoiceIntent, transition, verifyPreimage, billProgress } from "../src/core.mjs";
import { createFiberClient } from "../src/fiber-rpc.mjs";
import { ckbTip } from "../src/ckb.mjs";

test("splitBill sums exactly, remainder distributed 1 rupiah at a time", () => {
  assert.deepEqual(splitBill(100_000, 3), [33_334, 33_333, 33_333]);
  assert.deepEqual(splitBill(50_000, 4), [12_500, 12_500, 12_500, 12_500]);
  for (const [total, n] of [[1, 1], [99_999, 7], [1_000_000, 50]]) {
    assert.equal(splitBill(total, n).reduce((a, b) => a + b, 0), total);
  }
});

test("splitBill rejects guardrail violations", () => {
  assert.throws(() => splitBill(0, 2), RangeError);
  assert.throws(() => splitBill(10.5, 2), RangeError);
  assert.throws(() => splitBill(1000, 0), RangeError);
  assert.throws(() => splitBill(1000, 51), RangeError);
  assert.throws(() => splitBill(100_000_001, 2), RangeError);
});

test("idrToShannon ceils so merchant is never underpaid", () => {
  assert.equal(idrToShannon(16_000, 16_000), 100_000_000n); // 1 CKB
  assert.ok(idrToShannon(1, 16_000) > 0n);
  assert.throws(() => idrToShannon(1000, 0), RangeError);
});

test("invoice intent: hash commitment, Fibt currency, expiry", () => {
  const i = createInvoiceIntent({ merchant: "Warung Bu Sari", label: "Nasi campur", amountIdr: 25_000, idrPerCkb: 16_000, ttlSeconds: 600, now: 1_000_000 });
  assert.equal(i.currency, "Fibt");
  assert.match(i.paymentHash, /^0x[0-9a-f]{64}$/);
  assert.equal(i.expiresAt, 1_600_000);
  assert.equal(i.fiberInvoiceAddress, null); // never fabricated
  assert.ok(verifyPreimage(i, i.preimage));
  assert.ok(!verifyPreimage(i, "0x" + "00".repeat(32)));
  assert.ok(!verifyPreimage(i, "garbage"));
});

test("state machine enforces Fiber invoice transitions + expiry", () => {
  const i = createInvoiceIntent({ merchant: "A", label: "", amountIdr: 1000, idrPerCkb: 1000, ttlSeconds: 60, now: 0 });
  transition(i, "Received", 1000);
  transition(i, "Paid", 2000);
  assert.equal(i.settlement, "paid");
  assert.throws(() => transition(i, "Open", 3000), /illegal/);
  const j = createInvoiceIntent({ merchant: "A", label: "", amountIdr: 1000, idrPerCkb: 1000, ttlSeconds: 60, now: 0 });
  assert.throws(() => transition(j, "Paid", 61_000), /expired/);
  assert.equal(j.status, "Expired");
});

test("billProgress tracks partial collection", () => {
  const mk = (amountIdr) => createInvoiceIntent({ merchant: "A", label: "", amountIdr, idrPerCkb: 1000 });
  const intents = [mk(30_000), mk(30_000), mk(40_000)];
  transition(intents[0], "Paid");
  assert.deepEqual(billProgress(intents), { totalIdr: 100_000, paidIdr: 30_000, remainingIdr: 70_000, paidCount: 1, payerCount: 3, complete: false });
});

test("fiber client reports NOT_CONNECTED instead of faking invoices", async () => {
  const dead = createFiberClient("http://127.0.0.1:9", async () => { throw new Error("ECONNREFUSED"); });
  const h = await dead.health();
  assert.equal(h.connected, false);
  await assert.rejects(() => dead.newInvoice({ amountRpcHex: "0x1", currency: "Fibt", merchant: "A", label: "", preimage: "0x" + "11".repeat(32), expiresAt: Date.now() + 60000 }),
    (e) => e.code === "FIBER_NOT_CONNECTED");
});

test("fiber client sends documented new_invoice params to a live node", async () => {
  let seen;
  const fakeFetch = async (url, opts) => {
    seen = JSON.parse(opts.body);
    return { ok: true, json: async () => ({ result: { invoice_address: "fibt1example" } }) };
  };
  const c = createFiberClient("http://127.0.0.1:8227", fakeFetch);
  const intent = createInvoiceIntent({ merchant: "Warung", label: "Kopi", amountIdr: 16_000, idrPerCkb: 16_000 });
  const inv = await c.newInvoice(intent);
  assert.equal(inv.invoice_address, "fibt1example");
  assert.equal(seen.method, "new_invoice");
  assert.equal(seen.params[0].amount, "0x5f5e100"); // 1 CKB in shannons
  assert.equal(seen.params[0].currency, "Fibt");
  assert.equal(seen.params[0].payment_preimage, intent.preimage);
});

test("ckbTip parses live-shaped tip header and fails over", async () => {
  const fetchImpl = async (url) => {
    if (url.includes("ckb.dev")) throw new Error("down");
    return { json: async () => ({ result: { number: "0x16576df", hash: "0xabc", timestamp: "0x1a288b8ac40" } }) };
  };
  const tip = await ckbTip(fetchImpl);
  assert.equal(tip.ok, true);
  assert.equal(tip.tipNumber, 23_426_783);
  const dead = await ckbTip(async () => { throw new Error("down"); });
  assert.equal(dead.ok, false);
  assert.equal(dead.errors.length, 2);
});
