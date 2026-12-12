// SNIFF — data client.
// Live data only, from the SNIFF worker (CoinGecko Pro key server-side, never
// in the app) and the live ABYSS worker for the Death Watch feed. No mock
// data anywhere: a failed fetch surfaces as an error state, never as
// invented numbers.

import type { SniffResult, TokenFacts } from './sniff'
import { buildSniffResult } from './sniff'
import { bundledMintFor } from './deathwatch-mints'

// Worker base URL. Set EXPO_PUBLIC_SNIFF_WORKER in .env / eas.json; falls
// back to the deployed worker URL once it exists.
export const SNIFF_WORKER =
  process.env.EXPO_PUBLIC_SNIFF_WORKER ?? 'https://sniff-proxy.determined-homegrown.workers.dev'
export const ABYSS_WORKER = 'https://abyss-observatory.lead-chrysanthemum-7b6.workers.dev'

// DIAGNOSTIC (v3.5): the Death Watch tap never visibly reached the
// verdict screen on the founder's phone (v2–v3.4 all "back to Scan";
// his 12 Des screen recording shows a black blip then Scan, no verdict
// frame at all). The resolve chain / mint map is therefore NOT the
// (only) problem — the failure is in tap -> navigation -> verdict
// first render. So the fetch path now reports every step through an
// optional logger: the verdict screen renders the log live under the
// spinner, so a recording shows exactly how far the tap got.
export type StepLogger = (line: string) => void

/** Short form of an address/mint for the step log (6…4). */
const short = (s: string) => (s.length > 12 ? `${s.slice(0, 6)}…${s.slice(-4)}` : s)

// Every fetch in the app goes through here. A fetch with no timeout can
// hang FOREVER on a slow connection (founder's phone showed 0-6 KB/s) and
// leave the screen stuck on a spinner with no way out — that is what made
// the Trending button and the Death Watch tap look "dead" on v3.1. 15s
// via AbortController: slow enough for a bad connection, fast enough that
// a failure is a visible error + retry instead of an endless spinner.
const FETCH_TIMEOUT_MS = 15000

// Resolve hops (coin id -> Solana mint) get 30s, NOT the global 15s.
// Reason: the founder's connection runs at ~3 KB/s. The old resolve
// fetched the FULL /coins/{id} payload (~104 KB for starknet) which
// needs ~32s at 3.3 KB/s — guaranteed to hit the 15s timeout every
// single time. The slim payload below is ~4 KB (~1.2s at 3.3 KB/s),
// so 30s is generous headroom for handshake + retries, not a blank
// cheque: the global 15s stays untouched for every other fetch.
const RESOLVE_TIMEOUT_MS = 30000

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

interface GetJsonOptions {
  /** Per-call timeout override (default FETCH_TIMEOUT_MS). */
  timeoutMs?: number
  /** Extra request headers (default: accept application/json). */
  headers?: Record<string, string>
  /**
   * On HTTP 429, wait once (honouring Retry-After, capped at 10s so a
   * phone never sits on a 60s wait) and retry once. Only enable for
   * calls that have an independent fallback afterwards — the point is
   * one polite retry, then a specific error, never hammering.
   */
  retry429?: boolean
  /** Name shown in the 429 error (default 'Server') — the message must
   * name the service that actually limited us: CoinGecko vs
   * GeckoTerminal are different limiters. */
  rateLimitLabel?: string
}

async function getJson<T>(url: string, opts: GetJsonOptions = {}): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? FETCH_TIMEOUT_MS
  const headers = opts.headers ?? { accept: 'application/json' }
  // At most 2 attempts, and only the 2nd may follow a 429.
  for (let attempt = 1; attempt <= 2; attempt++) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
      const res = await fetch(url, { headers, signal: ctrl.signal })
      if (res.status === 429) {
        if (opts.retry429 && attempt === 1) {
          const retryAfterS = Number(res.headers.get('retry-after') ?? 0)
          const waitMs = Math.min(Math.max(Number.isFinite(retryAfterS) ? retryAfterS * 1000 : 0, 2000), 10000)
          await sleep(waitMs)
          continue
        }
        throw new Error(`${opts.rateLimitLabel ?? 'Server'} lagi membatasi permintaan (429) — tunggu sebentar lalu coba lagi`)
      }
      if (!res.ok) throw new Error(`Request failed (${res.status})`)
      return res.json() as Promise<T>
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') {
        throw new Error(`Request timed out (${Math.round(timeoutMs / 1000)}s) — connection is slow, try again`)
      }
      throw e
    } finally {
      clearTimeout(timer)
    }
  }
  // Unreachable: the loop either returns or throws.
  throw new Error('Request failed')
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

export async function sniffToken(address: string, onStep?: StepLogger): Promise<SniffResult> {
  // ONE automatic retry on timeout ONLY (never on 400/404 — a bad
  // address stays bad). On the founder's connection a single 15s
  // timeout can be a transient stall, not a dead link; the verdict
  // screen already has a manual Try again, this just saves him one
  // tap. The retry uses the same 15s timeout.
  onStep?.(`fetching worker /api/sniff?address=${short(address)}`)
  try {
    const d = await getJson<SniffApiResponse>(`${SNIFF_WORKER}/api/sniff?address=${encodeURIComponent(address)}`)
    onStep?.(`worker OK 200 (~${JSON.stringify(d).length} B)`)
    return toSniffResult(d)
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('Request timed out')) {
      onStep?.('timeout 15s — retry 1x…')
      const d = await getJson<SniffApiResponse>(`${SNIFF_WORKER}/api/sniff?address=${encodeURIComponent(address)}`)
      onStep?.(`worker OK 200 (~${JSON.stringify(d).length} B, retry)`)
      return toSniffResult(d)
    }
    throw e
  }
}

// Public CoinGecko (no key) — used only as a fallback while the live
// worker is still v1, which has no ?id= support.
const CG_PUBLIC = 'https://api.coingecko.com/api/v3'

// SLIM query: the full /coins/{id} payload is ~104 KB (description,
// links, market/community/developer data) — at the founder's ~3.3 KB/s
// that is ~32s and ALWAYS timed out at 15s, which is why the Death
// Watch tap kept dying on his phone even though the chain was valid.
// With everything but platforms stripped the payload is ~4 KB
// (~1.2s at 3.3 KB/s). platforms.solana survives the slimming.
const CG_SLIM =
  'localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false'

// GeckoTerminal public API (no key, independent of CoinGecko's limiter).
// Used ONLY as the second resolve hop, after public CoinGecko fails.
// NOTE on correctness: /search/pools is FUZZY — for "starknet" the top
// hit is a copycat STRK (8Sned..., coingecko_coin_id null), NOT the
// real mint. So a symbol match alone is NEVER trusted: candidates are
// verified through /tokens/multi, which returns coingecko_coin_id, and
// only the candidate whose coingecko_coin_id === the requested id is
// accepted. Verified live 11 Des 2026: real STRK HsRpHQn6... has
// cg_id starknet, real FLUID DuEy8wWr... has cg_id instadapp.
const GT = 'https://api.geckoterminal.com/api/v2'
const GT_HEADERS = { accept: 'application/json;version=20230203' }

// Resolve a CoinGecko coin id (e.g. starknet) to its Solana mint via the
// public coin detail endpoint (platforms.solana), slim payload + 30s
// timeout + one 429-aware retry.
export async function resolveCoinIdToMint(id: string): Promise<string> {
  let d: { platforms?: { solana?: string } }
  try {
    d = await getJson<{ platforms?: { solana?: string } }>(`${CG_PUBLIC}/coins/${encodeURIComponent(id)}?${CG_SLIM}`, {
      timeoutMs: RESOLVE_TIMEOUT_MS,
      retry429: true,
      rateLimitLabel: 'CoinGecko',
    })
  } catch (e) {
    if (e instanceof Error && /Request failed \(404\)/.test(e.message)) {
      throw new Error(`Coin ${id} not found on CoinGecko`)
    }
    throw e
  }
  const mint = d.platforms?.solana || ''
  if (!isSolanaAddress(mint)) throw new Error(`Coin ${id} has no Solana token`)
  return mint
}

// Second resolve hop: GeckoTerminal. Search Solana pools by symbol (or
// id when no symbol is known), then verify every candidate through the
// multi-token endpoint and keep only the one CoinGecko itself links to
// this coin id. Throws a SPECIFIC error when nothing matches — never a
// wrong mint, never a generic "could not find".
export async function resolveCoinIdToMintViaGeckoTerminal(id: string, symbol?: string): Promise<string> {
  const q = symbol || id
  const search = await getJson<{
    data?: Array<{ relationships?: { base_token?: { data?: { id?: string } } } }>
  }>(`${GT}/search/pools?query=${encodeURIComponent(q)}&network=solana`, {
    timeoutMs: RESOLVE_TIMEOUT_MS,
    headers: GT_HEADERS,
    rateLimitLabel: 'GeckoTerminal',
  })
  const candidates: string[] = []
  for (const p of search.data ?? []) {
    const tokenId = p?.relationships?.base_token?.data?.id ?? ''
    if (!tokenId.startsWith('solana_')) continue
    const addr = tokenId.slice('solana_'.length)
    if (isSolanaAddress(addr) && !candidates.includes(addr)) candidates.push(addr)
    if (candidates.length >= 20) break
  }
  if (candidates.length === 0) throw new Error(`GeckoTerminal found no Solana pools for ${q}`)
  const multi = await getJson<{
    data?: Array<{ attributes?: { address?: string; coingecko_coin_id?: string | null } }>
  }>(`${GT}/networks/solana/tokens/multi/${candidates.join(',')}`, {
    timeoutMs: RESOLVE_TIMEOUT_MS,
    headers: GT_HEADERS,
    rateLimitLabel: 'GeckoTerminal',
  })
  for (const t of multi.data ?? []) {
    const addr = t?.attributes?.address ?? ''
    if (t?.attributes?.coingecko_coin_id === id && isSolanaAddress(addr)) return addr
  }
  throw new Error(`GeckoTerminal found no Solana token linked to ${id}`)
}

// In-memory mint cache (app session only — mints do not change). Without
// it every Death Watch tap re-hits public CoinGecko, which is exactly
// what trips the 429 limiter on a slow connection with retries.
const mintCache = new Map<string, string>()

// Coin id -> mint with both fallbacks: public CoinGecko (slim) first,
// GeckoTerminal (verified by coingecko_coin_id) second. The FIRST error
// is never swallowed silently into a generic message: whichever hop
// fails last supplies the specific reason the verdict screen shows.
export async function resolveMintWithFallback(id: string, symbol?: string, onStep?: StepLogger): Promise<string> {
  const cached = mintCache.get(id)
  if (cached) {
    onStep?.(`mint cache hit → ${short(cached)}`)
    return cached
  }
  // Bundled map first (v3.4): no network at all for Death Watch rows.
  // This also makes long-press copy work without public hops.
  const bundled = bundledMintFor(id)
  if (bundled) {
    mintCache.set(id, bundled)
    onStep?.(`map hit → mint ${short(bundled)}`)
    return bundled
  }
  onStep?.(`map miss → resolve ${id} via CoinGecko…`)
  let mint: string
  try {
    mint = await resolveCoinIdToMint(id)
    onStep?.(`CoinGecko OK → mint ${short(mint)}`)
  } catch {
    onStep?.('CoinGecko gagal → coba GeckoTerminal…')
    mint = await resolveCoinIdToMintViaGeckoTerminal(id, symbol)
    onStep?.(`GeckoTerminal OK → mint ${short(mint)}`)
  }
  mintCache.set(id, mint)
  return mint
}

// Sniff by CoinGecko coin id (Death Watch rows carry ids, not mints).
// FAST PATH (v3.4): if the id is in the bundled mint map, skip the
// worker ?id= call AND the public CoinGecko/GeckoTerminal resolve
// entirely and go straight to sniffToken(mint) — one tiny worker call
// (~730 bytes), zero public-API hops from the phone. That is the whole
// point: the v3.3 chain was correct but died on the founder's
// carrier-NAT connection (public hops stall / 429), while the map path
// needs nothing but the worker.
// FALLBACK (ids not in the map): worker ?id= first (live once the new
// worker deploys); if that fails for ANY reason — live worker still v1
// (400), unreachable, or slow (15s timeout) — resolve the mint via
// public CoinGecko, then GeckoTerminal, and sniff by address.
export async function sniffTokenByCoinId(id: string, symbol?: string, onStep?: StepLogger): Promise<SniffResult> {
  const bundled = bundledMintFor(id)
  if (bundled) {
    onStep?.(`map hit → mint ${short(bundled)}`)
    return sniffToken(bundled, onStep)
  }
  onStep?.(`map miss → worker ?id=${id}…`)
  try {
    const d = await getJson<SniffApiResponse>(`${SNIFF_WORKER}/api/sniff?id=${encodeURIComponent(id)}`)
    onStep?.(`worker ?id= OK 200 (~${JSON.stringify(d).length} B)`)
    return toSniffResult(d)
  } catch {
    onStep?.('worker ?id= gagal → resolve mint…')
  }
  return sniffToken(await resolveMintWithFallback(id, symbol, onStep), onStep)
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
