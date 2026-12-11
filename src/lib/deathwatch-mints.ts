// SNIFF — bundled Death Watch mint map (v3.4).
//
// WHY THIS EXISTS: the v3.3 resolve chain (worker ?id= -> public
// CoinGecko slim /coins/{id} -> worker ?address=, GeckoTerminal as
// second hop) was proven correct in Node but STILL failed on the
// founder's phone (v3.3, 0.3.0, 5 taps, 12 Des 2026). The v3.3 APK
// itself was verified byte-for-byte to contain the fix, so the chain
// is not wrong — the founder's connection is: ~3.3-9.3 KB/s on a
// carrier-shared NAT IP, where the public CoinGecko / GeckoTerminal
// hops stall into the 15s/30s timeouts or hit the shared-IP 429
// limiter (this VM hit 429 on 5 of 11 public CG calls at 1.2s pacing
// while building this map — the limiter is real, not theoretical).
// The verdict error screen then sends him back to Scan, which looks
// identical to the old bug.
//
// THE FIX: the Death Watch tap no longer needs ANY public-API hop.
// A token's Solana mint NEVER changes for a CoinGecko coin id, so the
// top-10 feed rows' mints are bundled statically. Tapping a row in
// the map goes straight to sniffToken(mint) — one tiny worker call
// (~730 bytes), zero public hops from the phone. Ids NOT in the map
// still fall back to the v3.3 chain (worker ?id= -> CG slim -> GT).
//
// GENERATED: 12 Des 2026 ~01:35 WIB from the LIVE ABYSS Death Watch
// feed (fetchedAt 2026-12-11T18:35:42Z) — top 10 rows — each mint
// resolved via public CoinGecko slim /coins/{id} (platforms.solana)
// and validated with isSolanaAddress. starknet (STRK) is included
// as an 11th entry: it topped the feed earlier on 11 Des and is the
// founder's tap test case. The feed rotates, so a row that leaves the
// top 10 stays tappable through this map; a NEW row not in the map
// uses the fallback chain.

export interface DeathWatchMintEntry {
  /** Solana mint address (immutable for this coin id). */
  mint: string
  symbol: string
  name: string
}

/** CoinGecko coin id -> Solana mint, for the Death Watch top 10 (+ STRK). */
export const DEATH_WATCH_MINTS: Record<string, DeathWatchMintEntry> = {
  // Live feed 2026-12-11T18:35:42Z, rank order.
  'gate-wrapped-btc': { mint: 'gtBTCGWvSRYYoZpU9UZj6i3eUGUpgksXzzsbHk2K9So', symbol: 'GTBTC', name: 'Gate Wrapped BTC' },
  zetachain: { mint: 'BdpN5F9DQwm3rFbzT3xJiCLeUbjQHUphLCKEKfYPtnaK', symbol: 'ZETA', name: 'ZetaChain' },
  instadapp: { mint: 'DuEy8wWrzCUun5ZbbG9hkVqXqqicpTQw8gB7nEAzpCHQ', symbol: 'FLUID', name: 'Fluid' },
  'binance-staked-sol': { mint: 'BNso1VUJnh4zcfpZa6986Ea66P6TCp59hvtNJ8b1X85', symbol: 'BNSOL', name: 'Binance Staked SOL' },
  'jupiter-staked-sol': { mint: 'jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v', symbol: 'JUPSOL', name: 'Jupiter Staked SOL' },
  msol: { mint: 'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So', symbol: 'MSOL', name: 'Marinade Staked SOL' },
  'socean-staked-sol': { mint: '5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm', symbol: 'INF', name: 'Sanctum Infinity' },
  'phantom-staked-sol': { mint: 'pSo1f9nQXWgXibFtKf7NWYxb5enAM4qfP6UJSiXRQfL', symbol: 'PSOL', name: 'Phantom Staked SOL' },
  'blazestake-staked-sol': { mint: 'bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1', symbol: 'BSOL', name: 'BlazeStake Staked SOL' },
  'hashnote-usyc': { mint: '7LWanZteUKtvFjv4MHYgKXXdAuCQYFPJysL9pxxdRQGn', symbol: 'USYC', name: 'Circle USYC' },
  // Founder tap test case — topped the feed earlier on 11 Des 2026.
  starknet: { mint: 'HsRpHQn6VbyMs5b5j5SV6xQ2VvpvvCCzu19GjytVSCoz', symbol: 'STRK', name: 'Starknet' },
}

/** Bundled mint for a CoinGecko coin id, or undefined if not in the map. */
export function bundledMintFor(id: string): string | undefined {
  return DEATH_WATCH_MINTS[id]?.mint
}
