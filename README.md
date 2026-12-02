# Long Tail Radar

**Project name:** Long Tail Radar  
**Pitch:** Surface the least-liquid corner of the Solana ecosystem with CoinGecko market data, then verify live token supplies on-chain — one dashboard from micro-cap discovery to mainnet truth.

## What it does

1. **Long-tail scanners** — pulls the *lowest market-cap* Solana-ecosystem assets from CoinGecko (`/coins/markets?category=solana-ecosystem&order=market_cap_asc`) so micro-caps surface first, not the top 10 again.
2. **Trending** — CoinGecko `/search/trending` for attention before a token earns a rank.
3. **On-chain verify** — uses `@solana/web3.js` against **mainnet-beta** to read confirmed slot and `getTokenSupply` / `getTokenLargestAccounts` for curated mints (wSOL, USDC, BONK, JUP), so the UI story is not API-only.

Optional **Phantom connect** shows the wallet address in the header (demo runs fully without a wallet).

## Role of CoinGecko API

CoinGecko is the **sole market-data plane**: prices, 24h change, volume, market cap, category filter (`solana-ecosystem`), and trending search. Without CoinGecko there is no long-tail ranking, no USD context for on-chain supply, and no cross-asset comparison.

## How the project uses Solana

- `Connection(clusterApiUrl('mainnet-beta'))`
- `getSlot('confirmed')` — live cluster health
- `getTokenSupply(PublicKey)` — decimals + raw supply for each mint
- `getTokenLargestAccounts(PublicKey)` — top-holder sample
- Optional Phantom `connect()` for a real user pubkey

## Run

```bash
npm install
npm run dev
```

Open the printed local URL. Build: `npm run build`.

## Eligibility checklist (hackathon form)

| Field | Value |
| --- | --- |
| Public GitHub repository | Publish this folder as a public repo before submit |
| Demo video ≤ 3 min | Screen-record: hero → long-tail table → trending → on-chain verify → refresh |
| Project name | Long Tail Radar |
| One-line pitch | See above |
| CoinGecko API role | Sole market-data plane (markets + trending + category filter) |
| Solana usage | web3.js mainnet slot, token supply, top holders, optional Phantom |
| Team X handles | Fill with your handles at submit |

## Notes

- CoinGecko free/public endpoints used; Analyst plan can swap in a key via `VITE_CG_KEY` if desired (not required for the demo).
- Deadline: **2026-12-15T23:59:59Z** (Superteam Long Tail × Coingecko).
