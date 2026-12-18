// Adapter to a real Fiber node (fnn) JSON-RPC endpoint.
// There is NO shared public Fiber RPC for this hackathon (official brief:
// "there will be no shared public LSP service... Teams should plan to run
// the Fiber service their project needs locally"). So this adapter talks
// to the operator's own fnn and reports NOT_CONNECTED honestly instead
// of faking an invoice address.

export class FiberNotConnected extends Error {
  constructor(url, cause) {
    super(`Fiber node not reachable at ${url}: ${cause}`);
    this.code = "FIBER_NOT_CONNECTED";
  }
}

export function createFiberClient(url = process.env.FIBER_RPC_URL || "http://127.0.0.1:8227", fetchImpl = fetch) {
  let seq = 0;
  async function call(method, params, timeoutMs = 4000) {
    let res;
    try {
      res = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: ++seq, jsonrpc: "2.0", method, params }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      throw new FiberNotConnected(url, e.message);
    }
    if (!res.ok) throw new FiberNotConnected(url, `HTTP ${res.status}`);
    const body = await res.json();
    if (body.error) throw new Error(`Fiber RPC ${method} error: ${JSON.stringify(body.error)}`);
    return body.result;
  }
  return {
    url,
    nodeInfo: () => call("node_info", []),
    listPeers: () => call("list_peers", []),
    listChannels: () => call("list_channels", [{}]),
    // Real invoice creation on the operator's node. Amount is RPC hex
    // shannons, currency Fibt = testnet (fiber.world invoice guide).
    newInvoice: (intent) =>
      call("new_invoice", [{
        amount: intent.amountRpcHex,
        currency: intent.currency,
        description: `${intent.merchant}: ${intent.label}`.slice(0, 120),
        payment_preimage: intent.preimage,
        expiry: Math.max(60, Math.floor((intent.expiresAt - Date.now()) / 1000)),
      }]),
    getInvoice: (paymentHash) => call("get_invoice", [{ payment_hash: paymentHash }]),
    async health() {
      try {
        const info = await this.nodeInfo();
        return { connected: true, url, version: info?.version ?? null, pubkey: info?.pubkey ?? null };
      } catch (e) {
        return { connected: false, url, error: e.message };
      }
    },
  };
}
