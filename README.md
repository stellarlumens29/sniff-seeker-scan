# SNIFF — Scan Before You Buy

A native Android app for Seeker. Point the camera at a token QR code (or paste an address, or search a name) and get a plain-language verdict — **SAFE / CAUTION / DANGER** — with a 0–100 Sniff Score and every reason backed by its live number.

Built for the CoinGecko x Superteam **Long Tail: Seeker Mobile Apps** hackathon (deadline 15 Dec 2026). Rex, the GeckoTerminal gecko, is the in-app guide: he does the sniffing, sharp and analytical, in his official role. Rex in this app is our own code-drawn gecko character in the app's dark abyss style — no official mascot artwork is redrawn or copied.

## What it does

- **Scan** — camera QR scan is the primary input, plus scan from gallery / screenshot (on-device QR decode), paste an address, or search by name or symbol
- **Verdict** — Sniff Score 0–100 with six reasons, each showing its live number, its source, and what would change the score: liquidity, holder concentration, mint / freeze authority, recent sell pressure, pool age, trading activity
- **Sell simulation** — "if you sell $1,000 now you get about $Y after slippage", estimated from pool liquidity and labelled as an estimate; a live Jupiter quote replaces it on the swap sheet
- **Wallet** — Mobile Wallet Adapter connect + Sign-In With Solana, live holdings + PnL (CoinGecko wallet endpoints via the worker: total value, top holdings with 24h change, realized/unrealized PnL), Jupiter swap quote. A real swap only ever executes with an explicit confirmation tap — quote-only until then, labelled honestly
- **Alerts that actually arrive** — price alerts plus alerts when liquidity drops sharply or a large seller enters, on watched tokens; local notifications while the app is open, and server push notifications (Expo Push, checked by the worker every 15 minutes) that arrive even when the app is closed
- **Death Watch feed** — the Solana long-tail tokens closest to dying (volume collapse vs own 7-day baseline, fading days, weekly price fall, thin liquidity), tokens visually sinking as risk rises
- **Verdict history per token** — score yesterday vs today, what changed
- **Watchlist, scan history, trending feed**
- **Shareable verdict card** — score, verdict, top 3 reasons, QR to the token on GeckoTerminal, made for X

## How CoinGecko API is used

Every number in the app is live CoinGecko data. The app never talks to CoinGecko directly — it talks to a small Cloudflare Worker (`worker/sniff-worker.js`) that holds the Pro API key server-side and calls these on-chain endpoints:

- `GET /onchain/networks/solana/tokens/{address}` — price, market cap, FDV, 24h volume; `.../tokens/{address}/pools` — top pool by liquidity (liquidity, age, DEX); `.../tokens/{address}/info` — mint/freeze authority, holders, honeypot flag; `.../top_holders` — top-10 concentration; `.../pools/{pool}/trades` — recent buy/sell split
- `GET /onchain/networks/solana/tokens/{address}/info` — mint / freeze authority, holders, top-10 distribution, honeypot flag, GT score
- `GET /onchain/networks/solana/tokens/{address}/top_holders` — holder concentration
- `GET /onchain/networks/solana/pools/{pool}/trades` — recent trades, buy vs sell split
- `GET /onchain/search/pools` — search by name, symbol or address
- `GET /onchain/networks/solana/trending_pools` — trending feed
- `GET /onchain/wallets/{address}/balances?networks=solana` + `GET /onchain/wallets/{address}/pnl` — wallet holdings (total value, per-token value and 24h change) and realized/unrealized PnL, shown on the Wallet tab when a wallet is connected

The Death Watch feed reuses the live ABYSS worker's `/api/deathwatch` endpoint (same death-risk math). Jupiter quotes come from the public Jupiter quote API (no key).

Attribution follows the official CoinGecko attribution guide: market data shows "Data powered by CoinGecko", on-chain data shows "On-chain data powered by GeckoTerminal", placed visibly close to the data. Logos are used unaltered, only where attribution requires them. Sniff is an independent hackathon project, not endorsed by or partnered with CoinGecko.

## How Solana is used

- **Mobile Wallet Adapter** — connect a Seeker / Solana wallet, Sign-In With Solana, read balances
- **Solana Kit (`@solana/kit`)** — account and transaction plumbing via the template's wallet feature
- **Jupiter Aggregator** — swap quotes for the scanned token (quote-only until the user explicitly confirms a swap)
- **Token addresses** — every scan resolves to a Solana mint address; security facts (mint / freeze authority, holders) come from the mint's on-chain data via CoinGecko

## Setup

```bash
npm install
```

Set the worker URL (public config only, no keys):

```bash
cp .env.example .env
# EXPO_PUBLIC_SNIFF_WORKER=https://sniff-proxy.determined-homegrown.workers.dev
```

Run the dev client (Mobile Wallet Adapter needs a development build — Expo Go will not work):

```bash
npx expo prebuild -p android
npx expo run:android
```

Or build with EAS (cloud build — local Gradle needs network access Java does not have on some sandboxed VMs):

```bash
npx eas-cli build -p android --profile preview
```

## The worker (server-side, key never in the app)

```bash
node worker/build-deploy.mjs   # injects the key from the local .env into worker/.deploy/ (gitignored)
cd worker/.deploy && npx wrangler@latest deploy --temporary
```

Server push alerts need one extra step: a KV namespace for push registrations (`wrangler kv namespace create PUSH_REGISTRATIONS`, id into `worker/kv-namespace-id.txt` — gitignored — then rebuild the bundle so the binding is emitted). Without it, `/api/push/*` answers 503 and local alerts remain the fallback.

The CoinGecko Pro API key is **never** in this repo, in the app, in logs, in screenshots, or in video frames. It exists only in the local `.env` used at deploy time and inside the deployed Worker bundle.

## Screenshots

Screenshots and the demo video are captured from the emulator / a real Seeker device once the first EAS build lands — this README is updated with them then. No mockups are ever presented as the real app.

## Status

In progress for the 15 Dec 2026 deadline. APK v1 runs on a real phone with live data (BONK = 65 CAUTION verified). UI v2 (new Rex gecko, custom icon set, Moon Night design system from the official CoinGecko Brand Kit, real CoinGecko + GeckoTerminal logos in attribution) is wired in, server push alerts are implemented in app + worker (needs the KV namespace + worker redeploy to go live), and wallet holdings + PnL are live in code. APK v2 (EAS preview build) is the next step, then phone testing of scan → verdict + wallet connect + sign. See `GOAL.md` in the project workspace for the live checklist.
