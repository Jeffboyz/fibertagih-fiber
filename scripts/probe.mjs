// Real-data probe: live CKB testnet tip + Fiber node health.
// Usage: npm run probe   (FIBER_RPC_URL=http://127.0.0.1:8227 by default)
import { ckbTip } from "../src/ckb.mjs";
import { createFiberClient } from "../src/fiber-rpc.mjs";

console.log("CKB Pudge testnet:", JSON.stringify(await ckbTip(), null, 2));
console.log("Fiber node:", JSON.stringify(await createFiberClient().health(), null, 2));
