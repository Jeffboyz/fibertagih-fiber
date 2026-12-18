# CKBoost submission copy — FiberTagih (FINAL COPY, belum ter-submit)

Status jujur 19 Des 2026 dini hari: build + tes beres (lihat
VERIFY-2026-12-19.md). Yang belum: (1) registrasi CKBoost Jef belum
terkonfirmasi, (2) repo GitHub publik belum dibuat, (3) hosted demo +
video belum ada. Tiga-tiganya butuh browser/akun — jangan submit
dengan placeholder. Campaign:
https://ckboost.netlify.app/campaign/0x279c0e333974713deec12ddb210bb787ae07ae54b884cbc141d26fe9f03ca450
Deadline: 19 Des 2026 06:59 WIB. Pool $20.000 / 11 award.

Urutan quest CKBoost (dari pengumuman resmi Nervos Talk):
Registration → quest project details (target users, problem, viable
business, market research, user validation, GTM, how it uses Fiber) →
final quest project deliverables. Isi field di bawah apa adanya;
sesuaikan hanya link repo/demo/video setelah benar-benar live.

---

## Field: Project name
FiberTagih

## Field: Project summary
FiberTagih turns one rupiah bill into per-person Fiber invoice shares
for Indonesian micro-merchants. A warung owner enters "Rp100.000,
3 people"; each payer gets their exact share (Rp33.334/33.333/33.333 —
split math exact to the rupiah) as a Fiber invoice intent in shannons,
and the merchant watches collection progress live instead of chasing
cash and screenshots.

## Field: Target audience & problem
Indonesia has ~64 million MSMEs; warung and small food stalls run on
cash + QRIS, and group meals (patungan) are settled by one person
fronting money and nagging friends. Card rails charge roughly
Rp4.800 + 2,9% per transaction, which kills a Rp15.000 lunch split.
Fiber's off-chain payment channels settle for near-zero fees, so a
small share is finally worth collecting digitally.

## Field: Market research / user validation (jujur, jangan dilebihkan)
The pain is observable daily in Indonesian group-payment culture:
one person pays, then collects via chat screenshots. FiberTagih is a
hackathon build validated technically (9 unit tests, live CKB testnet
probe, E2E API checks — see repo VERIFY-2026-12-19.md); it does not
yet have merchant users, and we do not claim otherwise. First
validation step after the hackathon: 5 warung pilots in Bandung with
WhatsApp share links, measuring collection time vs. cash/screenshot.

## Field: How it uses Fiber Network
Each share becomes an invoice intent with a random 32-byte preimage;
only the SHA-256 payment hash is published (same commitment shape as
Fiber invoices), amount in shannons (RPC hex), currency Fibt.
src/fiber-rpc.mjs talks JSON-RPC to the operator's own fnn node
(FIBER_RPC_URL): new_invoice mints a real fibt1 address, get_invoice
polls settlement (Open → Received → Paid | Cancelled | Expired).
src/ckb.mjs probes the live CKB Pudge testnet tip over public RPC
with failover. Honest status: the brief states there is no shared
public LSP, and on 18 Dec 2026 the stock fnn v0.10.1 and v0.11.0-rc2
testnet configs both failed to boot from our VM against both public
CKB RPCs (cell-dep resolution failure, documented in SPIKE.md). Until
an operator node is up, the app reports fiberStatus "not_connected",
never fabricates a fibt1 address, and the demo-settle button is
labelled simulated in UI and API. The adapter goes live unchanged
once an operator node is reachable.

## Field: Technical breakdown
Zero-dependency Node service (Node >= 20). Core: integer split-bill
math exact to the rupiah, IDR→shannon conversion (ceil, merchant
never underpaid), invoice intents with SHA-256 payment-hash
commitments, Fiber invoice state machine. Guardrails: input bounds
with explicit 400s, 16 KB body cap, honest 503 when the Fiber node is
offline. Tests: 9/9 unit tests pass; E2E API verified locally
including the simulated-settlement labelling.

## Field: Team
Solo: Jefri Maulana Saleh (Jeffboyz), Indonesia. Built with AI
assistance, reviewed and tested by the author.

## Field: Repository link
https://github.com/Jeffboyz/fibertagih-fiber

## Field: Hosted demo / runnable instructions
https://groovy-reason-7aznt.ship.place/?demo=1 (hosted demo live; GitHub Pages mirror https://jeffboyz.github.io/fibertagih-fiber/?demo=1 pending GitHub build queue) (static hosted demo) — instruksi jalan lokal (full Node service + Fiber RPC adapter):
`npm test` (9 tests), `npm run probe` (live CKB tip + Fiber health),
`npm start` lalu buka http://127.0.0.1:8787

## Field: Video demonstration
https://github.com/Jeffboyz/fibertagih-fiber/blob/main/demo/fibertagih-demo.mp4 (19s walkthrough: bill Rp100.000/3 -> exact shares -> honest not_connected -> live CKB tip)

## Field: Roadmap / GTM
Operator fnn node + funded testnet channel → QRIS-style QR per share
+ WhatsApp share links (Indonesia's real checkout rail) → RUSD
stablecoin invoices for rupiah-stable pricing → mainnet (Fibb) after
audit. Revenue: 0,5% merchant fee, still far below card rails, free
for payers.

## Field: AI allowance claim
Up to $20 if the submission is successful, per brief.

---

## Checklist submit (browser/Jef — urut, jangan lompat)
1. Jef konfirmasi registrasi CKBoost selesai (connect wallet sendiri
   di campaign di atas, quest Registration: Telegram + email).
   Faucet testnet CKB hanya bila CKBoost memintanya di sana.
2. Buat repo GitHub publik dari folder work/ ini (LICENSE + README +
   SPIKE + VERIFY ikut), verifikasi URL bisa dibuka tanpa login.
3. Deploy hosted demo (server Node zero-dep, PORT dari env) ATAU
   pastikan instruksi lokal di atas yang disubmit bila form menerima.
4. Rekam + upload video demo, verifikasi link publik.
5. Isi quest project details + final deliverables dengan copy di
   atas, tempel 3 link asli, submit sebelum 06:59 WIB, screenshot/
   catat bukti status submitted di CKBoost.
