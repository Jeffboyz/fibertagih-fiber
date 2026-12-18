// Live CKB Pudge testnet probe over public JSON-RPC (read-only).
// Endpoints from Nervos docs/community listing; failover in order.
export const CKB_TESTNET_RPCS = [
  "https://testnet.ckb.dev/rpc",
  "https://testnet.ckbapp.dev/rpc",
];

export async function ckbTip(fetchImpl = fetch, endpoints = CKB_TESTNET_RPCS) {
  const errors = [];
  for (const url of endpoints) {
    const started = Date.now();
    try {
      const res = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "get_tip_header", params: [] }),
        signal: AbortSignal.timeout(10_000),
      });
      const body = await res.json();
      if (!body.result) throw new Error(JSON.stringify(body.error || body));
      return {
        ok: true,
        endpoint: url,
        latencyMs: Date.now() - started,
        tipNumber: Number(BigInt(body.result.number)),
        tipHash: body.result.hash,
        tipTimestampMs: Number(BigInt(body.result.timestamp)),
      };
    } catch (e) {
      errors.push(`${url}: ${e.message}`);
    }
  }
  return { ok: false, errors };
}
