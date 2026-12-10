// SNIFF — local storage: watchlist, scan history, alerts, verdict history.
// MMKV via react-native-mmkv. Everything is keyed by token address.

import { createMMKV } from 'react-native-mmkv'

export const storage = createMMKV({ id: 'sniff-store' })

export interface WatchItem {
  address: string
  symbol: string
  name: string
  image?: string | null
  score: number
  verdict: 'SAFE' | 'CAUTION' | 'DANGER'
  addedAt: string
}

export interface HistoryItem {
  address: string
  symbol: string
  name: string
  image?: string | null
  score: number
  verdict: 'SAFE' | 'CAUTION' | 'DANGER'
  scannedAt: string
}

export interface AlertItem {
  id: string
  address: string
  symbol: string
  kind: 'price' | 'liquidity' | 'seller'
  direction: 'above' | 'below'
  threshold: number
  createdAt: string
  triggeredAt?: string | null
  lastValue?: number | null
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = storage.getString(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  storage.set(key, JSON.stringify(value))
}

const WATCH_KEY = 'watchlist'
const HISTORY_KEY = 'history'
const ALERTS_KEY = 'alerts'
const VERDICT_HISTORY_KEY = 'verdict-history'
const SCAN_DRAFT_KEY = 'scan-draft'

// Scan-screen drafts: the Scan tab remounts when the user navigates away
// (e.g. tap a Death Watch row, hit the verdict error screen, come back),
// which wipes local useState. Persisting pasted + query in MMKV keeps the
// founder's typing alive across the round-trip. Cleared only after a
// successful sniff navigation (see go() in src/app/index.tsx).
export interface ScanDraft {
  pasted: string
  query: string
}
export function getScanDraft(): ScanDraft {
  return readJson<ScanDraft>(SCAN_DRAFT_KEY, { pasted: '', query: '' })
}
export function saveScanDraft(d: ScanDraft) {
  writeJson(SCAN_DRAFT_KEY, d)
}
export function clearScanDraft() {
  storage.remove(SCAN_DRAFT_KEY)
}

export function getWatchlist(): WatchItem[] {
  return readJson<WatchItem[]>(WATCH_KEY, [])
}
export function isWatched(address: string): boolean {
  return getWatchlist().some((w) => w.address === address)
}
export function toggleWatch(item: WatchItem): boolean {
  const list = getWatchlist()
  const i = list.findIndex((w) => w.address === item.address)
  if (i >= 0) {
    list.splice(i, 1)
    writeJson(WATCH_KEY, list)
    return false
  }
  list.unshift(item)
  writeJson(WATCH_KEY, list)
  return true
}

export function getHistory(): HistoryItem[] {
  return readJson<HistoryItem[]>(HISTORY_KEY, [])
}
export function addHistory(item: HistoryItem) {
  const list = getHistory().filter((h) => h.address !== item.address)
  list.unshift(item)
  writeJson(HISTORY_KEY, list.slice(0, 100))
}
export function clearHistory() {
  writeJson(HISTORY_KEY, [])
}

export function getAlerts(): AlertItem[] {
  return readJson<AlertItem[]>(ALERTS_KEY, [])
}
export function addAlert(a: AlertItem) {
  const list = getAlerts()
  list.unshift(a)
  writeJson(ALERTS_KEY, list)
}
export function removeAlert(id: string) {
  writeJson(
    ALERTS_KEY,
    getAlerts().filter((a) => a.id !== id),
  )
}
export function markAlertTriggered(id: string, value: number) {
  const list = getAlerts().map((a) =>
    a.id === id ? { ...a, triggeredAt: new Date().toISOString(), lastValue: value } : a,
  )
  writeJson(ALERTS_KEY, list)
}

// Verdict history per token: score yesterday vs today, what changed.
// Stored as address -> [{ score, verdict, at, reasons: string[] }]
export interface VerdictSnapshot {
  score: number
  verdict: string
  at: string
  topReasons: string[]
}
export function getVerdictHistory(address: string): VerdictSnapshot[] {
  const all = readJson<Record<string, VerdictSnapshot[]>>(VERDICT_HISTORY_KEY, {})
  return all[address] ?? []
}
export function addVerdictSnapshot(address: string, snap: VerdictSnapshot) {
  const all = readJson<Record<string, VerdictSnapshot[]>>(VERDICT_HISTORY_KEY, {})
  const list = [snap, ...(all[address] ?? [])].slice(0, 30)
  all[address] = list
  writeJson(VERDICT_HISTORY_KEY, all)
}
