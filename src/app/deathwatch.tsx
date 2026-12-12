// SNIFF — Death Watch feed. The tokens closest to dying, from the live
// ABYSS worker's Death Watch endpoint (same death-risk math: volume collapse
// vs own 7-day baseline, fading days, weekly price fall, thin liquidity).
// Tokens visually sink and fade as their death score rises — the deeper the
// score, the deeper they sink.

import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import * as Clipboard from 'expo-clipboard'
import { SafeAreaView } from 'react-native-safe-area-context'
import { deathWatch, resolveMintWithFallback, type DeathWatchRow } from '../lib/api'
import { fmtUSD, fmtPct, shortAddress } from '../lib/format'
import { Rex } from '../components/Rex'
import Attribution from '../components/Attribution'

function deathColor(score: number): string {
  return score >= 80 ? '#FF3A33' : score >= 60 ? '#FF8A3D' : score >= 40 ? '#FFDD33' : '#00A83E'
}

export default function DeathWatchScreen() {
  const [rows, setRows] = useState<DeathWatchRow[]>([])
  const [note, setNote] = useState('')
  const [fetchedAt, setFetchedAt] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Long-press copy (Bug 2): the resolved mint per coin id, cached so a
  // second long-press does not re-hit CoinGecko; the banner confirms it.
  const [copied, setCopied] = useState<{ mint: string; symbol: string } | null>(null)
  const [copyError, setCopyError] = useState<string | null>(null)
  const mintCache = useRef(new Map<string, string>())
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // DIAGNOSTIC (v3.5): the tap never visibly reached the verdict screen
  // on the founder's phone (v2–v3.4 all "back to Scan"; his 12 Des
  // recording shows a black blip then Scan, no verdict frame at all).
  // So the tap FIRST paints a persistent strip with the tapped coin,
  // THEN navigates after 300ms (long enough for a frame in a screen
  // recording even if navigation fails). If the strip shows and the
  // verdict never opens, the failure is navigation/crash, not the
  // resolve chain. If the strip never shows, the tap itself is not
  // registering (e.g. the floating Chrome downloads window covering
  // the row). The strip stays until navigation succeeds (this screen
  // unmounts) or a navigation error replaces it.
  const [tapStrip, setTapStrip] = useState<string | null>(null)
  const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const openVerdict = useCallback((r: DeathWatchRow) => {
    setTapStrip(`Membuka verdict ${r.symbol}… (id=${r.id})`)
    if (navTimer.current) clearTimeout(navTimer.current)
    navTimer.current = setTimeout(() => {
      try {
        router.push({ pathname: '/verdict', params: { id: r.id, symbol: r.symbol, t: String(Date.now()) } })
      } catch (e) {
        setTapStrip(`Navigasi gagal: ${e instanceof Error ? e.message : 'unknown error'}`)
      }
    }, 300)
  }, [])

  useEffect(() => {
    return () => {
      if (navTimer.current) clearTimeout(navTimer.current)
    }
  }, [])

  const load = useCallback(async () => {
    try {
      const d = await deathWatch()
      setRows(d.top)
      setNote(d.note)
      setFetchedAt(d.fetchedAt)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load Death Watch')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Long-press a row copies that token's Solana mint address (resolved
  // via public CoinGecko, then GeckoTerminal — same hardened path as
  // the verdict, so it also works on a slow connection). Never copies
  // the CoinGecko id itself — that is not an address.
  const copyMint = useCallback(async (r: DeathWatchRow) => {
    setCopyError(null)
    try {
      let mint = mintCache.current.get(r.id)
      if (!mint) {
        mint = await resolveMintWithFallback(r.id, r.symbol)
        mintCache.current.set(r.id, mint)
      }
      await Clipboard.setStringAsync(mint)
      setCopied({ mint, symbol: r.symbol })
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(null), 2500)
    } catch {
      setCopyError(`Could not resolve ${r.symbol} mint address — try again`)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    }
  }, [])

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>DEATH WATCH</Text>
          <Text style={styles.sub}>tokens closest to dying — live from CoinGecko</Text>
        </View>
        <Rex mood="caution" size={60} />
      </View>

      {copied ? (
        <Text style={styles.copiedBanner}>Copied {shortAddress(copied.mint)} — {copied.symbol} mint address</Text>
      ) : null}
      {copyError ? <Text style={styles.copyErrorBanner}>{copyError}</Text> : null}
      {tapStrip ? <Text style={styles.tapStrip}>{tapStrip}</Text> : null}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#4BCC00" size="large" />
          <Text style={styles.centerText}>Rex is listening for fading heartbeats…</Text>
          <Text style={styles.centerSub}>Taking a while? Your connection may be slow.</Text>
          <Pressable style={styles.retry} onPress={load}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
          <Pressable style={styles.retry} onPress={load}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} tintColor="#4BCC00" />}
        >
          <Text style={styles.hint}>Tap a row for its verdict · long-press to copy its mint address</Text>
          {rows.map((r, i) => {
            const sink = Math.min(1, r.deathScore / 100)
            return (
              <Pressable
                key={r.id}
                style={[styles.row, { opacity: 1 - sink * 0.45, transform: [{ translateY: sink * 10 }] }]}
                // Rows carry CoinGecko coin ids (e.g. starknet), NOT Solana
                // mints — push id + symbol, verdict resolves it to a mint.
                // The t param forces a fresh fetch if the same row is
                // tapped again after coming back (expo-router may treat
                // an identical push as a no-op). v3.5: tap goes through
                // openVerdict, which paints the diagnostic strip first.
                onPress={() => openVerdict(r)}
                // Long-press copies the token's Solana mint address.
                onLongPress={() => void copyMint(r)}
                delayLongPress={400}
              >
                <View style={styles.rankWrap}>
                  <Text style={styles.rank}>#{i + 1}</Text>
                  <View style={[styles.depthBar, { height: 8 + sink * 44, backgroundColor: deathColor(r.deathScore) }]} />
                </View>
                <View style={styles.main}>
                  <Text style={styles.symbol}>
                    {r.symbol} <Text style={styles.name}>· {r.name}</Text>
                  </Text>
                  <Text style={styles.reason} numberOfLines={2}>
                    {r.reason}
                  </Text>
                  <Text style={styles.meta}>
                    {r.price != null ? fmtUSD(r.price) : 'n/a'} · vol {fmtUSD(r.volume)} · 24h {fmtPct(r.change24)}
                    {r.daysFading != null && r.daysFading >= 2 ? ` · faded ${r.daysFading}d` : ''}
                  </Text>
                </View>
                <View style={styles.scoreWrap}>
                  <Text style={[styles.score, { color: deathColor(r.deathScore) }]}>{r.deathScore}</Text>
                  <Text style={styles.word}>{r.deathWord.toUpperCase()}</Text>
                </View>
              </Pressable>
            )
          })}
          <Text style={styles.note}>{note}</Text>
          <Attribution />
          <Text style={styles.attribution}>
            Fetched {fetchedAt ? new Date(fetchedAt).toLocaleTimeString() : ''}
          </Text>
          <View style={{ height: 24 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0D1217', paddingHorizontal: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 },
  title: { fontSize: 28, fontWeight: '800', color: '#E9F2EC', letterSpacing: 4 },
  sub: { fontSize: 12, color: '#B9CFC2', marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  centerText: { color: '#B9CFC2', marginTop: 14, textAlign: 'center' },
  centerSub: { color: '#7E938A', fontSize: 12, marginTop: 6, textAlign: 'center' },
  copiedBanner: {
    backgroundColor: 'rgba(0,168,62,0.15)',
    borderWidth: 1,
    borderColor: '#00A83E',
    color: '#00A83E',
    fontSize: 13,
    fontWeight: '700',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 12,
    textAlign: 'center',
  },
  copyErrorBanner: {
    backgroundColor: 'rgba(255,58,51,0.12)',
    borderWidth: 1,
    borderColor: '#FF3A33',
    color: '#FF3A33',
    fontSize: 13,
    fontWeight: '700',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 12,
    textAlign: 'center',
  },
  // Diagnostic tap strip (v3.5): amber so it stands out from the green
  // copy banner in a screen recording.
  tapStrip: {
    backgroundColor: 'rgba(255,221,51,0.12)',
    borderWidth: 1,
    borderColor: '#FFDD33',
    color: '#FFDD33',
    fontSize: 13,
    fontWeight: '700',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 12,
    textAlign: 'center',
  },
  hint: { color: '#7E938A', fontSize: 11, marginTop: 12, textAlign: 'center' },
  error: { color: '#FF3A33', textAlign: 'center', lineHeight: 20 },
  retry: { backgroundColor: '#4BCC00', borderRadius: 12, paddingVertical: 11, paddingHorizontal: 22, marginTop: 16 },
  retryText: { color: '#0D1217', fontWeight: '800' },
  row: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: '#1E2E28',
    borderRadius: 16,
    padding: 13,
    marginTop: 10,
  },
  rankWrap: { alignItems: 'center', width: 30 },
  rank: { color: '#B9CFC2', fontSize: 12, fontWeight: '800' },
  depthBar: { width: 4, borderRadius: 2, marginTop: 6 },
  main: { flex: 1 },
  symbol: { fontSize: 16, fontWeight: '800', color: '#E9F2EC' },
  name: { fontSize: 12, fontWeight: '600', color: '#B9CFC2' },
  reason: { color: '#DCE8DF', fontSize: 13, lineHeight: 18, marginTop: 4 },
  meta: { color: '#B9CFC2', fontSize: 12, marginTop: 6 },
  scoreWrap: { alignItems: 'flex-end', justifyContent: 'flex-start' },
  score: { fontSize: 26, fontWeight: '800' },
  word: { color: '#B9CFC2', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  note: { color: '#7E938A', fontSize: 11, lineHeight: 16, marginTop: 14 },
  attribution: { color: '#7E938A', fontSize: 11, textAlign: 'center', marginTop: 10, lineHeight: 16 },
})
