// FiberTagih server: split-bill checkout API + static UI. Zero deps.
// Honesty contract: an intent is only marked Paid via (a) a real fnn
// get_invoice returning Paid, or (b) explicit demo-settle which is
// labelled simulated in the response and UI. Never silently.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { splitBill, createInvoiceIntent, transition, billProgress, verifyPreimage } from "./src/core.mjs";
import { createFiberClient } from "./src/fiber-rpc.mjs";
import { ckbTip } from "./src/ckb.mjs";

const fiber = createFiberClient();
const bills = new Map(); // billId -> {id, merchant, label, intents[]}

const publicIntent = ({ preimage, ...rest }) => rest;
const publicBill = (b) => ({ ...b, intents: b.intents.map(publicIntent), progress: billProgress(b.intents) });

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 16_384) throw new Error("body too large");
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}

export async function handle(req, res) {
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && url.pathname === "/") {
      return send(res, 200, await readFile(new URL("./public/index.html", import.meta.url), "utf8"), "text/html; charset=utf-8");
    }
    if (req.method === "GET" && url.pathname === "/api/health") {
      const [ckb, fib] = await Promise.all([ckbTip(), fiber.health()]);
      return send(res, 200, { ckbTestnet: ckb, fiberNode: fib });
    }
    if (req.method === "POST" && url.pathname === "/api/bills") {
      const { merchant, label = "", totalIdr, payers, idrPerCkb } = await readJson(req);
      const shares = splitBill(totalIdr, payers);
      const intents = shares.map((amountIdr, i) =>
        createInvoiceIntent({ merchant, label: `${label} (share ${i + 1}/${payers})`, amountIdr, idrPerCkb }));
      // Try to mint real Fiber invoices if the operator node is up.
      let fiberStatus = "not_connected";
      for (const intent of intents) {
        try {
          const inv = await fiber.newInvoice(intent);
          intent.fiberInvoiceAddress = inv.invoice_address;
          fiberStatus = "live";
        } catch (e) {
          if (e.code !== "FIBER_NOT_CONNECTED") throw e;
          break;
        }
      }
      const bill = { id: intents[0].id.slice(0, 8), merchant, label, totalIdr, fiberStatus, intents };
      bills.set(bill.id, bill);
      return send(res, 201, publicBill(bill));
    }
    const m = url.pathname.match(/^\/api\/bills\/([0-9a-f]+)(?:\/(poll|demo-settle))?$/);
    if (m) {
      const bill = bills.get(m[1]);
      if (!bill) return send(res, 404, { error: "bill not found" });
      if (req.method === "GET" && !m[2]) return send(res, 200, publicBill(bill));
      if (req.method === "POST" && m[2] === "poll") {
        // Real settlement check against fnn; honest error when offline.
        for (const intent of bill.intents.filter((i) => i.status === "Open" || i.status === "Received")) {
          const inv = await fiber.getInvoice(intent.paymentHash);
          const status = inv?.invoice?.status ?? inv?.status;
          if (status && status !== intent.status) transition(intent, status);
        }
        return send(res, 200, publicBill(bill));
      }
      if (req.method === "POST" && m[2] === "demo-settle") {
        const { intentId } = await readJson(req);
        const intent = bill.intents.find((i) => i.id === intentId);
        if (!intent) return send(res, 404, { error: "intent not found" });
        // Simulated payer reveals the preimage; verification is real
        // cryptography, the payment itself is labelled simulated.
        if (!verifyPreimage(intent, intent.preimage)) return send(res, 500, { error: "preimage mismatch" });
        transition(intent, "Paid");
        intent.settlement = "simulated_demo";
        return send(res, 200, { ...publicBill(bill), warning: "SIMULATED settlement for demo only — no Fiber payment occurred" });
      }
    }
    return send(res, 404, { error: "not found" });
  } catch (e) {
    const code = e.code === "FIBER_NOT_CONNECTED" ? 503 : 400;
    return send(res, code, { error: e.message, code: e.code || "BAD_REQUEST" });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8787);
  createServer(handle).listen(port, () => console.log(`FiberTagih on http://127.0.0.1:${port}`));
}
