# Fiber spike evidence — 18 Dec 2026 (17:35–17:40 WIB)

## CKB Pudge testnet public RPC: LIVE
- `POST https://testnet.ckb.dev/rpc get_tip_header` → tip #23,426,783
  (`0x666f0c470da2ada9…`), later #23,426,809, ~0.6–1.0 s latency.
- `https://testnet.ckbapp.dev/rpc` → same tip. Failover works.

## Fiber node (fnn) boot: BLOCKED on public RPC
Downloaded official release binaries, throwaway testnet key, stock
testnet config (ports moved to 127.0.0.1:18227/18228):

- `fnn Fiber v0.10.1 (d9b6bbd 2026-11-14)` with
  `ckb.rpc_url=https://testnet.ckbapp.dev/` →
  `Error: Exit because failed to init contracts context: Cannot resolve
  cell dep for type id Script { … args: 0xf7e45888… }`
- Same binary with `https://testnet.ckb.dev/` → same error, other script
  (`args: 0x3cb7c030…`).
- `fnn Fiber v0.11.0-rc2 (b6f722f 2026-12-02)` → same error.
- RPC port never came up in any attempt. Node dirs + throwaway keys deleted.

Interpretation: public CKB RPC/indexer cannot resolve the Fiber
FundingLock/CommitmentLock type-id cell deps right now, so a self-hosted
testnet Fiber node cannot boot from this VM today. This matches the
brief's warning that teams must run their own Fiber service and that no
shared public LSP exists for the hackathon. A browser WASM node
(`@nervosnetwork/fiber-js`) still needs a funded channel (faucet CKB +
channel open against the public bottle peer) before any payment settles.

## Conclusion
Invoice-intent checkout + live CKB probe + fnn RPC adapter: buildable
and built. Real Fiber settlement before the 19 Dec 06:59 WIB deadline:
not honestly achievable without (a) a working operator node and
(b) CKBoost registration under Jef's own wallet.
