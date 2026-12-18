# FiberTagih — patungan & tagihan UMKM di Fiber Network

Split-bill checkout for Indonesian micro-merchants (warung, small shops,
freelancers): one rupiah bill is split into per-person Fiber invoice
intents, and the merchant watches collection progress in real time.
Card rails charge ~Rp4.800 + 2,9% per transaction, which kills a
Rp15.000 lunch split; Fiber payment channels settle off-chain for
near-zero fees, so a Rp33.334 share is finally worth collecting digitally.

## Links
- Repo: https://github.com/Jeffboyz/fibertagih-fiber
- Hosted demo (static, same split/hash logic in-browser + live CKB testnet probe): https://groovy-reason-7aznt.ship.place/?demo=1 (hosted demo live; GitHub Pages mirror https://jeffboyz.github.io/fibertagih-fiber/?demo=1 pending GitHub build queue)

## Run

```bash
npm test          # 9 unit tests, zero dependencies, Node >= 20
npm run probe     # live CKB Pudge testnet tip + Fiber node health
npm start         # http://127.0.0.1:8787
```

## How it uses Fiber

- Each share becomes an invoice intent with a random 32-byte preimage;
  only the SHA-256 payment hash is published (same commitment shape as
  Fiber invoices), amount in shannons (RPC hex), currency `Fibt`.
- `src/fiber-rpc.mjs` talks JSON-RPC to the operator's own `fnn` node
  (`FIBER_RPC_URL`, default `http://127.0.0.1:8227`): `new_invoice`
  mints a real `fibt1…` address, `get_invoice` polls settlement
  (`Open → Received → Paid | Cancelled | Expired`).
- `src/ckb.mjs` probes the live CKB Pudge testnet tip over public RPC
  with failover (`testnet.ckb.dev` → `testnet.ckbapp.dev`).

## What is fully working vs simulated (honest status, 18 Dec 2026)

Working: split math (exact to the rupiah), IDR→shannon conversion,
invoice intents + preimage verification, state machine, live CKB
testnet probe, Fiber RPC adapter, UI, tests.

Not yet live: real Fiber settlement. The official brief states there is
no shared public LSP for this hackathon, and on 18 Dec 2026 the stock
`fnn` v0.10.1 and v0.11.0-rc2 testnet configs both failed to boot from
our VM against both public CKB RPCs (`Cannot resolve cell dep for type
id …` during contracts-context init — see `SPIKE.md`). Until an operator
node is up, the app reports `fiberStatus: "not_connected"`, never
fabricates a `fibt1…` address, and the demo-settle button is labelled
simulated in UI and API (`settlement: "simulated_demo"`).

## Roadmap

1. Operator `fnn` on a public server + funded testnet channel to a
   public peer; flip `FIBER_RPC_URL` and invoices go live with no code change.
2. QRIS-style QR per share, WhatsApp share link (Indonesia's real checkout rail).
3. RUSD stablecoin invoices so merchants price in rupiah-equivalent
   without CKB volatility; mainnet (`Fibb`) after audit.
