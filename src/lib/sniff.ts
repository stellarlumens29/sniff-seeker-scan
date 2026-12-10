// SNIFF — the Sniff Score engine.
// Pure function: live CoinGecko on-chain numbers in, a 0-100 score plus a
// plain-language reason for every point out. No fabricated numbers anywhere:
// every reason carries the live value it was judged from, and a line saying
// what would change the score. Verdict words are ours (SAFE / CAUTION /
// DANGER), never Bagcheck's wording.

export type Verdict = 'SAFE' | 'CAUTION' | 'DANGER'

export interface SniffReason {
  id: string
  label: string
  detail: string
  value: string
  source: string
  points: number // points contributed to the 0-100 score (can be negative)
  maxPoints: number
  whatWouldChange: string
  tone: 'good' | 'warn' | 'bad'
}

export interface TokenFacts {
  address: string
  name: string
  symbol: string
  image?: string | null
  decimals: number | null
  priceUsd: number | null
  mcapUsd: number | null
  volume24hUsd: number | null
  priceChange24h: number | null
  liquidityUsd: number | null
  poolName: string | null
  poolDex: string | null
  poolCreatedAt: string | null
  poolAgeDays: number | null
  mintAuthority: string | null | undefined // null = renounced / none, string = active
  freezeAuthority: string | null | undefined
  honeypot: boolean | null
  gtScore: number | null
  holders: number | null
  top10Share: number | null // 0..1
  topHolderShare: number | null // 0..1
  buyVolume24h: number | null
  sellVolume24h: number | null
  trades24h: number | null
  fdvUsd: number | null
}

export interface SellSimulation {
  sellUsd: number
  youGetUsd: number | null
  slippagePct: number | null
  method: 'jupiter' | 'pool-estimate'
  note: string
}

export interface SniffResult {
  facts: TokenFacts
  score: number
  verdict: Verdict
  reasons: SniffReason[]
  fetchedAt: string
  sellSim: SellSimulation | null
}

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v))
}

export function verdictFor(score: number): Verdict {
  if (score >= 70) return 'SAFE'
  if (score >= 40) return 'CAUTION'
  return 'DANGER'
}

export function verdictColor(v: Verdict): string {
  return v === 'SAFE' ? '#00A83E' : v === 'CAUTION' ? '#FFDD33' : '#FF3A33'
}

export function scoreReasons(f: TokenFacts): SniffReason[] {
  const reasons: SniffReason[] = []
  const usd = (v: number | null) =>
    v == null
      ? 'n/a'
      : v >= 1e6
        ? '$' + (v / 1e6).toFixed(2) + 'M'
        : v >= 1e3
          ? '$' + (v / 1e3).toFixed(1) + 'K'
          : '$' + v.toFixed(2)

  // 1. Liquidity — 25 pts. Can you actually sell?
  const liq = f.liquidityUsd
  let liqPts = 0
  let liqTone: SniffReason['tone'] = 'bad'
  let liqDetail = ''
  if (liq == null) {
    liqDetail = 'No pool liquidity reported, so Rex cannot tell if a sale would go through'
  } else if (liq >= 1_000_000) {
    liqPts = 25; liqTone = 'good'
    liqDetail = `Deep pool, a sale barely moves the price`
  } else if (liq >= 250_000) {
    liqPts = 20; liqTone = 'good'
    liqDetail = `Healthy pool for a token this size`
  } else if (liq >= 50_000) {
    liqPts = 14; liqTone = 'warn'
    liqDetail = `Thin pool, a bigger sale would push the price down`
  } else if (liq >= 10_000) {
    liqPts = 7; liqTone = 'warn'
    liqDetail = `Very thin pool, selling even a small amount hurts`
  } else {
    liqPts = 0; liqTone = 'bad'
    liqDetail = `Almost no liquidity, selling may be impossible at the shown price`
  }
  reasons.push({
    id: 'liquidity',
    label: 'Liquidity',
    detail: liqDetail,
    value: liq == null ? 'n/a' : usd(liq),
    source: 'GeckoTerminal top pool',
    points: liqPts,
    maxPoints: 25,
    whatWouldChange:
      liq == null || liq < 250_000
        ? 'If liquidity grows past $250K, this reason adds up to ' + (25 - liqPts) + ' points'
        : 'Liquidity is already strong here',
    tone: liqTone,
  })

  // 2. Holder concentration — 20 pts.
  const top10 = f.top10Share
  let hPts = 10
  let hTone: SniffReason['tone'] = 'warn'
  let hDetail = ''
  if (top10 == null) {
    hDetail = 'Holder split is not published for this token yet'
    hPts = 10
  } else if (top10 <= 0.2) {
    hPts = 20; hTone = 'good'
    hDetail = `Top 10 wallets hold only ${(top10 * 100).toFixed(0)}% of supply, well spread out`
  } else if (top10 <= 0.4) {
    hPts = 15; hTone = 'good'
    hDetail = `Top 10 wallets hold ${(top10 * 100).toFixed(0)}% of supply`
  } else if (top10 <= 0.6) {
    hPts = 9; hTone = 'warn'
    hDetail = `Top 10 wallets hold ${(top10 * 100).toFixed(0)}% of supply, a few wallets can move it`
  } else {
    hPts = 2; hTone = 'bad'
    hDetail = `Top 10 wallets hold ${(top10 * 100).toFixed(0)}% of supply, a single dump can crush it`
  }
  reasons.push({
    id: 'holders',
    label: 'Holder concentration',
    detail: hDetail,
    value: top10 == null ? 'n/a' : (top10 * 100).toFixed(1) + '% in top 10',
    source: 'GeckoTerminal holder data',
    points: hPts,
    maxPoints: 20,
    whatWouldChange:
      top10 == null || top10 > 0.4
        ? 'If the top 10 share drops under 40%, this reason adds up to ' + (20 - hPts) + ' points'
        : 'Holders are already well spread',
    tone: hTone,
  })

  // 3. Mint / freeze authority — 20 pts. Hard safety facts.
  const mintOn = f.mintAuthority != null && f.mintAuthority !== ''
  const freezeOn = f.freezeAuthority != null && f.freezeAuthority !== ''
  let aPts = 20
  let aTone: SniffReason['tone'] = 'good'
  let aDetail = 'Mint and freeze authority are both off, nobody can print more or lock your tokens'
  if (mintOn && freezeOn) {
    aPts = 2; aTone = 'bad'
    aDetail = 'Mint authority AND freeze authority are both still on, the creator can print more and freeze wallets'
  } else if (mintOn) {
    aPts = 8; aTone = 'warn'
    aDetail = 'Mint authority is still on, the creator can print more tokens'
  } else if (freezeOn) {
    aPts = 10; aTone = 'warn'
    aDetail = 'Freeze authority is still on, wallets can be frozen'
  }
  if (f.honeypot) {
    aPts = 0; aTone = 'bad'
    aDetail = 'Flagged as a honeypot by GeckoTerminal, buys may go in but sales may never come out'
  }
  reasons.push({
    id: 'authority',
    label: 'Mint and freeze authority',
    detail: aDetail,
    value: f.honeypot ? 'honeypot flag' : mintOn || freezeOn ? 'active' : 'renounced',
    source: 'GeckoTerminal token info',
    points: aPts,
    maxPoints: 20,
    whatWouldChange:
      mintOn || freezeOn
        ? 'If the creator renounces mint and freeze authority, this reason jumps to 20 points'
        : 'Nothing to fix here, both authorities are already off',
    tone: aTone,
  })

  // 4. Sell pressure — 15 pts. Recent trades: are sellers winning?
  const buy = f.buyVolume24h
  const sell = f.sellVolume24h
  let sPts = 8
  let sTone: SniffReason['tone'] = 'warn'
  let sDetail = 'No recent trade split published for the top pool'
  let sVal = 'n/a'
  if (buy != null && sell != null && buy + sell > 0) {
    const sellShare = sell / (buy + sell)
    sVal = (sellShare * 100).toFixed(0) + '% sells'
    if (sellShare <= 0.45) {
      sPts = 15; sTone = 'good'
      sDetail = `Buyers are winning, only ${(sellShare * 100).toFixed(0)}% of recent volume is sells`
    } else if (sellShare <= 0.55) {
      sPts = 11; sTone = 'good'
      sDetail = `Buys and sells are roughly balanced at ${(sellShare * 100).toFixed(0)}% sells`
    } else if (sellShare <= 0.65) {
      sPts = 7; sTone = 'warn'
      sDetail = `Sellers are ahead, ${(sellShare * 100).toFixed(0)}% of recent volume is sells`
    } else {
      sPts = 2; sTone = 'bad'
      sDetail = `Heavy selling, ${(sellShare * 100).toFixed(0)}% of recent volume is sells`
    }
  }
  reasons.push({
    id: 'sellpressure',
    label: 'Recent sell pressure',
    detail: sDetail,
    value: sVal,
    source: 'GeckoTerminal top pool trades',
    points: sPts,
    maxPoints: 15,
    whatWouldChange:
      sPts < 15
        ? 'If buys take over and sells drop under 45% of volume, this reason adds up to ' + (15 - sPts) + ' points'
        : 'Buyers are already in control',
    tone: sTone,
  })

  // 5. Pool age — 10 pts.
  const age = f.poolAgeDays
  let pPts = 5
  let pTone: SniffReason['tone'] = 'warn'
  let pDetail = 'Pool age is unknown'
  if (age != null) {
    if (age >= 180) {
      pPts = 10; pTone = 'good'
      pDetail = `Pool has survived ${Math.floor(age)} days, it has been through market weather`
    } else if (age >= 30) {
      pPts = 8; pTone = 'good'
      pDetail = `Pool is ${Math.floor(age)} days old`
    } else if (age >= 7) {
      pPts = 5; pTone = 'warn'
      pDetail = `Pool is only ${Math.floor(age)} days old, still new`
    } else {
      pPts = 1; pTone = 'bad'
      pDetail = `Pool is ${age < 1 ? 'less than a day' : Math.floor(age) + ' days'} old, brand new pools are the riskiest`
    }
  }
  reasons.push({
    id: 'poolage',
    label: 'Pool age',
    detail: pDetail,
    value: age == null ? 'n/a' : age < 1 ? '<1 day' : `${Math.floor(age)} days`,
    source: 'GeckoTerminal top pool',
    points: pPts,
    maxPoints: 10,
    whatWouldChange:
      age == null || age < 30
        ? 'Time is the only fix here, the pool needs to survive past 30 days'
        : 'The pool has already proven it can last',
    tone: pTone,
  })

  // 6. Volume health — 10 pts. Is anyone actually trading it?
  const vol = f.volume24hUsd
  const mcap = f.mcapUsd
  let vPts = 5
  let vTone: SniffReason['tone'] = 'warn'
  let vDetail = 'No 24h volume reported'
  if (vol != null && mcap != null && mcap > 0) {
    const ratio = vol / mcap
    if (ratio >= 0.1) {
      vPts = 10; vTone = 'good'
      vDetail = `24h volume is ${(ratio * 100).toFixed(0)}% of market cap, the token is actively traded`
    } else if (ratio >= 0.02) {
      vPts = 7; vTone = 'good'
      vDetail = `24h volume is ${(ratio * 100).toFixed(1)}% of market cap`
    } else if (ratio >= 0.005) {
      vPts = 4; vTone = 'warn'
      vDetail = `24h volume is only ${(ratio * 100).toFixed(2)}% of market cap, trading is going quiet`
    } else {
      vPts = 1; vTone = 'bad'
      vDetail = `24h volume is only ${(ratio * 100).toFixed(2)}% of market cap, almost nobody is trading it`
    }
  } else if (vol != null) {
    vPts = vol >= 100_000 ? 8 : vol >= 10_000 ? 5 : 1
    vTone = vol >= 100_000 ? 'good' : vol >= 10_000 ? 'warn' : 'bad'
    vDetail = `24h volume is ${usd(vol)}`
  }
  reasons.push({
    id: 'volume',
    label: 'Trading activity',
    detail: vDetail,
    value: vol == null ? 'n/a' : usd(vol) + ' / 24h',
    source: 'CoinGecko market data',
    points: vPts,
    maxPoints: 10,
    whatWouldChange:
      vPts < 10
        ? 'If 24h volume climbs past 10% of market cap, this reason adds up to ' + (10 - vPts) + ' points'
        : 'Trading is already lively',
    tone: vTone,
  })

  return reasons
}

export function buildSniffResult(f: TokenFacts, fetchedAt: string): SniffResult {
  const reasons = scoreReasons(f)
  const score = clamp(
    reasons.reduce((a, r) => a + r.points, 0),
    0,
    100,
  )
  return { facts: f, score, verdict: verdictFor(score), reasons, fetchedAt, sellSim: null }
}

// Constant-product estimate of what a sell of `sellUsd` returns, from the
// top pool's liquidity. Labelled as an estimate in the UI; the Jupiter quote
// is the real number when it loads.
export function estimateSellFromPool(f: TokenFacts, sellUsd: number): SellSimulation {
  const liq = f.liquidityUsd
  const price = f.priceUsd
  if (liq == null || price == null || liq <= 0 || price <= 0) {
    return { sellUsd, youGetUsd: null, slippagePct: null, method: 'pool-estimate', note: 'No pool liquidity to estimate from' }
  }
  const reserveUsd = liq / 2 // assume a balanced pool, labelled as an estimate
  const reserveToken = reserveUsd / price
  const sellTokens = sellUsd / price
  const outUsd = (reserveUsd * sellTokens) / (reserveToken + sellTokens)
  const slippage = ((sellUsd - outUsd) / sellUsd) * 100
  return {
    sellUsd,
    youGetUsd: outUsd,
    slippagePct: slippage,
    method: 'pool-estimate',
    note: `Estimate from ${'$' + Math.round(liq).toLocaleString('en-US')} pool liquidity, balanced-pool assumption`,
  }
}
