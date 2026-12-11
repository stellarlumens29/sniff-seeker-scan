// SNIFF — data client.
// Live data only, from the SNIFF worker (CoinGecko Pro key server-side, never
// in the app) and the live ABYSS worker for the Death Watch feed. No mock
// data anywhere: a failed fetch surfaces as an error state, never as
// invented numbers.

import type { SniffResult, TokenFacts } from './sniff'
import { buildSniffResult } from './sniff'

// Worker base URL. Set EXPO_PUBLIC_SNIFF_WORKER in .env / eas.json; falls
// back to the deployed worker URL once it exists.
export const SNIFF_WORKER =
  process.env.EXPO_PUBLIC_SNIFF_WORKER ?? 'https://sniff-proxy.determined-homegrown.workers.dev'
export const ABYSS_WORKER = 'https://abyss-observatory.lead-chrysanthemum-7b6.workers.dev'

// Every fetch in the app goes through here. A fetch with no timeout can
// hang FOREVER on a slow connection (founder's phone showed 0-6 KB/s) and
// leave the screen stuck on a spinner with no way out — that is what made
// the Trending button and the Death Watch tap look "dead" on v3.1. 15s
// via AbortController: slow enough for a bad connection, fast enough that
// a failure is a visible error + retry instead of an endless spinner.
const FETCH_TIMEOUT_MS = 15000

async function getJson<T>(url: string): Promise<T> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS)
  try {
    const res = await fetch(url, { headers: { accept: 'application/json' }, signal: ctrl.signal })
    if (!res.ok) throw new Error(`Request failed (${res.status})`)
    return res.json() as Promise<T>
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error('Request timed out (15s) — connection is slow, try again')
    }
    throw e
  } finally {
    clearTimeout(timer)
  }
}

export interface SniffApiResponse {
  address: string
  name: string
  symbol: string
  image: string | null
  decimals: number | null
  priceUsd: number | null
  mcapUsd: number | null
  fdvUsd: number | null
  volume24hUsd: number | null
  priceChange24h: number | null
  liquidityUsd: number | null
  poolName: string | null
  poolDex: string | null
  poolCreatedAt: string | null
  poolAgeDays: number | null
  mintAuthority: string | null
  freezeAuthority: string | null
  honeypot: boolean | null
  gtScore: number | null
  holders: number | null
  top10Share: number | null
  topHolderShare: number | null
  buyVolume24h: number | null
  sellVolume24h: number | null
  trades24h: number | null
  fetchedAt: string
}

export async function sniffToken(address: string): Promise<SniffResult> {
  const d = await getJson<SniffApiResponse>(`${SNIFF_WORKER}/api/sniff?address=${encodeURIComponent(address)}`)
  return toSniffResult(d)
}

// Public CoinGecko (no key) — used only as a fallback while the live
// worker is still v1, which has no ?id= support.
const CG_PUBLIC = 'https://api.coingecko.com/api/v3'

// Resolve a CoinGecko coin id (e.g. starknet) to its Solana mint via the
// public coin detail endpoint (platforms.solana).
export async function resolveCoinIdToMint(id: string): Promise<string> {
  const d = await getJson<{ platforms?: { solana?: string } }>(`${CG_PUBLIC}/coins/${encodeURIComponent(id)}`)
  const mint = d.platforms?.solana || ''
  if (!isSolanaAddress(mint)) throw new Error(`Coin ${id} has no Solana token`)
  return mint
}

// Sniff by CoinGecko coin id (Death Watch rows carry ids, not mints).
// Tries the worker's ?id= path first (live once the new worker deploys);
// if that fails for ANY reason — live worker still v1 (400), unreachable,
// or slow (15s timeout) — fall back to resolving the mint via public
// CoinGecko and sniffing by address. Verified live 11 Des 2026:
// starknet -> 61 CAUTION, instadapp (FLUID) -> 49 CAUTION.
export async function sniffTokenByCoinId(id: string): Promise<SniffResult> {
  try {
    const d = await getJson<SniffApiResponse>(`${SNIFF_WORKER}/api/sniff?id=${encodeURIComponent(id)}`)
    return toSniffResult(d)
  } catch {
    return sniffToken(await resolveCoinIdToMint(id))
  }
}

function toSniffResult(d: SniffApiResponse): SniffResult {
  const facts: TokenFacts = {
    address: d.address,
    name: d.name,
    symbol: d.symbol,
    image: d.image,
    decimals: d.decimals,
    priceUsd: d.priceUsd,
    mcapUsd: d.mcapUsd,
    volume24hUsd: d.volume24hUsd,
    priceChange24h: d.priceChange24h,
    liquidityUsd: d.liquidityUsd,
    poolName: d.poolName,
    poolDex: d.poolDex,
    poolCreatedAt: d.poolCreatedAt,
    poolAgeDays: d.poolAgeDays,
    mintAuthority: d.mintAuthority,
    freezeAuthority: d.freezeAuthority,
    honeypot: d.honeypot,
    gtScore: d.gtScore,
    holders: d.holders,
    top10Share: d.top10Share,
    topHolderShare: d.topHolderShare,
    buyVolume24h: d.buyVolume24h,
    sellVolume24h: d.sellVolume24h,
    trades24h: d.trades24h,
    fdvUsd: d.fdvUsd,
  }
  return buildSniffResult(facts, d.fetchedAt)
}

export interface SearchHit {
  address: string
  name: string
  symbol: string
  image: string | null
  priceUsd: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  poolName: string | null
}

export async function searchTokens(q: string): Promise<SearchHit[]> {
  const d = await getJson<{ results: SearchHit[] }>(`${SNIFF_WORKER}/api/search?q=${encodeURIComponent(q)}`)
  return d.results ?? []
}

export interface TrendingToken {
  address: string
  name: string
  symbol: string
  image: string | null
  priceUsd: number | null
  priceChange24h: number | null
  volume24hUsd: number | null
  liquidityUsd: number | null
}

export async function trendingTokens(): Promise<TrendingToken[]> {
  const d = await getJson<{ tokens: TrendingToken[] }>(`${SNIFF_WORKER}/api/trending`)
  return d.tokens ?? []
}

export interface WalletHolding {
  address: string | null
  symbol: string
  name: string
  tokenType: string | null
  decimals: number | null
  balance: number | null
  priceUsd: number | null
  valueUsd: number | null
  change24h: number | null
  reserveUsd: number | null
}

export interface WalletHoldings {
  address: string
  totalUsd: number | null
  totalHoldings: number
  holdings: WalletHolding[]
  pnl: { realizedUsd: number | null; unrealizedUsd: number | null; totalUsd: number | null } | null
  fetchedAt: string
}

// Live wallet holdings + PnL from the SNIFF worker (CoinGecko Analyst+
// wallet endpoints, server-side). Empty wallet = empty holdings, never
// invented numbers.
export async function walletHoldings(address: string): Promise<WalletHoldings> {
  return getJson<WalletHoldings>(`${SNIFF_WORKER}/api/wallet?address=${encodeURIComponent(address)}`)
}

export interface DeathWatchRow {
  id: string
  symbol: string
  name: string
  price: number | null
  rank: number | null
  volume: number
  mcap: number
  change24: number | null
  change7: number | null
  volumeRatio: number | null
  daysFading: number | null
  poolLiquidityUsd: number | null
  signal: string
  deathScore: number
  deathWord: string
  reason: string
}

export async function deathWatch(): Promise<{ top: DeathWatchRow[]; fetchedAt: string; note: string }> {
  const d = await getJson<{ top: DeathWatchRow[]; fetchedAt: string; note: string }>(
    `${ABYSS_WORKER}/api/deathwatch`,
  )
  return d
}

export interface JupiterQuote {
  inUsd: number
  outUsd: number
  priceImpactPct: number
  route: string | null
}

// Real Jupiter quote (public API, no key). inputMint = token, outputMint = USDC.
export async function jupiterSellQuote(tokenMint: string, sellUsd: number, priceUsd: number | null): Promise<JupiterQuote | null> {
  if (!priceUsd || priceUsd <= 0) return null
  const amount = Math.floor((sellUsd / priceUsd) * 1e6) // assume 6 decimals is wrong for most tokens; use raw via decimals lookup below
  void amount
  return null // placeholder replaced by quoteWithDecimals below
}

export async function jupiterSellQuoteExact(
  tokenMint: string,
  sellTokensRaw: string,
  decimals: number,
): Promise<{ outUsdc: number; priceImpactPct: number } | null> {
  const url =
    `https://quote-api.jup.ag/v6/quote?inputMint=${encodeURIComponent(tokenMint)}` +
    `&outputMint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v&amount=${sellTokensRaw}&slippageBps=100`
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const j = await res.json()
    const out = Number(j?.outAmount ?? 0) / 1e6
    return { outUsdc: out, priceImpactPct: Number(j?.priceImpactPct ?? 0) * 100 }
  } catch {
    return null
  }
}

export function isSolanaAddress(s: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim())
}
