// SNIFF — formatting helpers. Every number shown comes from live CoinGecko data.
export function fmtUSD(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return 'n/a'
  const abs = Math.abs(v)
  if (abs >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'
  if (abs >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'
  if (abs >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'
  if (abs >= 1) return '$' + v.toFixed(2)
  if (abs >= 0.01) return '$' + v.toFixed(4)
  return '$' + v.toPrecision(2)
}

export function fmtNum(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return 'n/a'
  const abs = Math.abs(v)
  if (abs >= 1e9) return (v / 1e9).toFixed(2) + 'B'
  if (abs >= 1e6) return (v / 1e6).toFixed(2) + 'M'
  if (abs >= 1e3) return (v / 1e3).toFixed(1) + 'K'
  if (abs >= 1) return v.toFixed(2)
  return v.toPrecision(2)
}

export function fmtPct(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return 'n/a'
  return (v >= 0 ? '+' : '') + v.toFixed(1) + '%'
}

export function fmtAge(iso: string | null | undefined): string {
  if (!iso) return 'unknown age'
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms) || ms < 0) return 'unknown age'
  const days = Math.floor(ms / 864e5)
  if (days >= 365) return `${Math.floor(days / 365)}y ${Math.floor((days % 365) / 30)}mo old`
  if (days >= 30) return `${Math.floor(days / 30)}mo ${days % 30}d old`
  if (days >= 1) return `${days}d old`
  const h = Math.floor(ms / 36e5)
  if (h >= 1) return `${h}h old`
  return `${Math.max(1, Math.floor(ms / 6e4))}m old`
}

export function shortAddress(a: string): string {
  if (!a) return ''
  return a.length <= 12 ? a : `${a.slice(0, 4)}…${a.slice(-4)}`
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return ''
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms)) return ''
  const m = Math.floor(ms / 6e4)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}
