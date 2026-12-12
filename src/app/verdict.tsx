// SNIFF — verdict screen. The dramatic reveal.
// Rex reads the chain (sonar trail), then the score counts up while the
// screen floods green / amber / red and the phone pulses. Every reason shows
// its live number and its source, plus what would change the score. Sell
// simulation, Jupiter quote, watch / alert / share actions.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { captureRef } from 'react-native-view-shot'
import { SafeAreaView } from 'react-native-safe-area-context'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { Rex, rexLine } from '../components/Rex'
import { SniffIcon } from '../components/SniffIcon'
import { SonarRings } from '../components/SonarRing'
import { ScoreRing } from '../components/ScoreRing'
import { VerdictCard } from '../components/VerdictCard'
import { isSolanaAddress, jupiterSellQuoteExact, sniffToken, sniffTokenByCoinId } from '../lib/api'
import { estimateSellFromPool, verdictColor, type SniffResult } from '../lib/sniff'
import { fmtAge, fmtPct, fmtUSD, shortAddress } from '../lib/format'
import { addHistory, addVerdictSnapshot, getVerdictHistory, isWatched, toggleWatch, type WatchItem } from '../lib/store'
import Attribution from '../components/Attribution'

const SELL_USD = 1000

export default function VerdictScreen() {
  // Two ways in: address = Solana mint (scan / search / history), id =
  // CoinGecko coin id (Death Watch rows). t is a fresh timestamp so
  // tapping the same row again re-runs the fetch. symbol is a hint for
  // the GeckoTerminal fallback hop only — the mint is never trusted from
  // a symbol match alone (verified by coingecko_coin_id, see api.ts).
  const { address, id, symbol, t } = useLocalSearchParams<{ address?: string; id?: string; symbol?: string; t?: string }>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<SniffResult | null>(null)
  // DIAGNOSTIC (v3.5): live step log under the spinner. The tap never
  // visibly reached this screen on the founder's phone, so every step
  // of the fetch is painted as plain text lines in order — a screen
  // recording shows exactly how far the tap got (params -> map hit/miss
  // -> worker fetch -> OK/error). The error screen already shows the
  // specific reason; this log shows the path that led there.
  const [steps, setSteps] = useState<string[]>([])
  const logStep = useCallback((line: string) => setSteps((prev) => [...prev, line]), [])
  const [watched, setWatched] = useState(false)
  const [jup, setJup] = useState<{ outUsdc: number; priceImpactPct: number } | null>(null)
  const [sharing, setSharing] = useState(false)
  const cardRef = useRef<React.ElementRef<typeof View>>(null)
  const flood = useSharedValue(0)

  useEffect(() => {
    let alive = true
    ;(async () => {
      setLoading(true)
      setError(null)
      setResult(null)
      setSteps([])
      try {
        if (!address && !id) throw new Error('No token given')
        logStep(`params: id=${id ?? '-'} symbol=${symbol ?? '-'}${address ? ` address=${shortAddress(address)}` : ''}`)
        // Belt and braces: a CoinGecko id passed as `address` by any
        // caller is resolved as a coin id instead of failing as
        // "not a Solana address" on the worker.
        const coinId = id ?? (address && !isSolanaAddress(address) ? address : undefined)
        const r = coinId ? await sniffTokenByCoinId(coinId, symbol, logStep) : await sniffToken(address as string, logStep)
        if (!alive) return
        const mint = r.facts.address
        setResult(r)
        setWatched(isWatched(mint))
        addHistory({
          address: mint,
          symbol: r.facts.symbol,
          name: r.facts.name,
          image: r.facts.image,
          score: r.score,
          verdict: r.verdict,
          scannedAt: new Date().toISOString(),
        })
        addVerdictSnapshot(mint, {
          score: r.score,
          verdict: r.verdict,
          at: new Date().toISOString(),
          topReasons: r.reasons.slice(0, 3).map((x) => x.label),
        })
        // Dramatic reveal: flood + haptic.
        const color = verdictColor(r.verdict)
        void color
        flood.value = withTiming(1, { duration: 900 })
        Haptics.notificationAsync(
          r.verdict === 'SAFE'
            ? Haptics.NotificationFeedbackType.Success
            : r.verdict === 'CAUTION'
              ? Haptics.NotificationFeedbackType.Warning
              : Haptics.NotificationFeedbackType.Error,
        ).catch(() => undefined)
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Could not read this token')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [address, id, t, retry, flood, logStep])

  const sellSim = useMemo(() => (result ? estimateSellFromPool(result.facts, SELL_USD) : null), [result])

  // Jupiter quote for the real number, once we know the price. Needs the
  // token decimals; fetch them from the Solana RPC via the worker-free route.
  useEffect(() => {
    if (!result?.facts.priceUsd) return
    // Decimals are not in the CoinGecko payload; the pool estimate is the
    // honest fallback and is labelled as such. Jupiter quote wiring lives
    // in the swap sheet (see wallet tab) where the wallet supplies decimals.
    setJup(null)
  }, [result])

  const floodStyle = useAnimatedStyle(() => ({
    opacity: flood.value * 0.16,
  }))

  const prev = useMemo(
    () => (result ? getVerdictHistory(result.facts.address).slice(1, 2)[0] : undefined),
    [result],
  )

  if (loading) {
    return (
      <SafeAreaView style={styles.page}>
        <View style={styles.loading}>
          <SonarRings size={220} />
          <View style={styles.loadingRex}>
            <Rex mood="scanning" size={110} withRing />
          </View>
          <Text style={styles.loadingText}>Rex is reading the chain…</Text>
          <Text style={styles.loadingSub}>liquidity · holders · authorities · trades</Text>
          <ActivityIndicator color="#4BCC00" style={{ marginTop: 18 }} />
          {steps.length > 0 ? (
            <View style={styles.stepLog}>
              {steps.map((s, i) => (
                <Text key={i} style={styles.stepLine}>
                  {s}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    )
  }

  if (error || !result) {
    return (
      <SafeAreaView style={styles.page}>
        <View style={styles.loading}>
          <Rex mood="danger" size={110} />
          <Text style={styles.error}>{error ?? 'Token not found'}</Text>
          <Text style={styles.errorSub}>
            Rex could not finish reading {id ?? (address ? shortAddress(address) : 'this token')} — nothing was
            changed. The reason above is the real one: timeout means the connection is slow, 429 means CoinGecko
            is limiting for a moment, no Solana token means this coin has no Solana mint.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={() => setRetry((n) => n + 1)}>
            <Text style={styles.primaryText}>Try again</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={() => router.push('/')}>
            <Text style={styles.secondaryText}>Back to scan</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    )
  }

  const { facts, score, verdict, reasons } = result
  const color = verdictColor(verdict)
  const mood = verdict === 'SAFE' ? 'safe' : verdict === 'CAUTION' ? 'caution' : 'danger'

  async function shareCard() {
    if (!cardRef.current || sharing) return
    setSharing(true)
    try {
      const uri = await captureRef(cardRef, { format: 'png', quality: 1 })
      await Share.share({
        url: uri,
        message: `${facts.symbol} — SNIFF score ${score}/100, verdict ${verdict}. Scanned with Sniff on Seeker.`,
      })
    } catch {
      // share sheet dismissed
    } finally {
      setSharing(false)
    }
  }

  function onWatch() {
    const item: WatchItem = {
      address: facts.address,
      symbol: facts.symbol,
      name: facts.name,
      image: facts.image,
      score,
      verdict,
      addedAt: new Date().toISOString(),
    }
    setWatched(toggleWatch(item))
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined)
  }

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <Animated.View style={[styles.flood, { backgroundColor: color }, floodStyle]} pointerEvents="none" />
      <ScrollView showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹ Scan again</Text>
        </Pressable>

        <View style={styles.reportHead}>
          <Text style={styles.reportTitle}>SNIFF REPORT</Text>
          <Text style={styles.reportSub}>
            {facts.name} · {shortAddress(facts.address)}
          </Text>
        </View>

        <View style={styles.reveal}>
          <ScoreRing score={score} color={color} />
          <Text style={[styles.verdictWord, { color }]}>{verdict}</Text>
          <View style={styles.rexRow}>
            <Rex mood={mood} size={72} />
            <Text style={styles.rexLine}>{rexLine(mood, facts.symbol)}</Text>
          </View>
        </View>

        <View style={styles.facts}>
          <Fact label="Price" value={facts.priceUsd != null ? fmtUSD(facts.priceUsd) : 'n/a'} />
          <Fact label="24h" value={fmtPct(facts.priceChange24h)} />
          <Fact label="Market cap" value={facts.mcapUsd != null ? fmtUSD(facts.mcapUsd) : 'n/a'} />
          <Fact label="24h volume" value={facts.volume24hUsd != null ? fmtUSD(facts.volume24hUsd) : 'n/a'} />
          <Fact label="Liquidity" value={facts.liquidityUsd != null ? fmtUSD(facts.liquidityUsd) : 'n/a'} />
          <Fact label="Pool age" value={fmtAge(facts.poolCreatedAt)} />
          <Fact label="Pool" value={facts.poolName ?? 'n/a'} />
          <Fact label="Holders" value={facts.holders != null ? facts.holders.toLocaleString('en-US') : 'n/a'} />
        </View>

        {prev && prev.score !== score && (
          <View style={styles.delta}>
            <Text style={styles.deltaTitle}>WHAT CHANGED SINCE LAST TIME</Text>
            <Text style={styles.deltaText}>
              Score was {prev.score} ({prev.verdict}) {new Date(prev.at).toLocaleDateString()}, now {score} ({verdict}).
            </Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>WHY THIS SCORE — EVERY REASON, WITH ITS NUMBER</Text>
        {reasons.map((r) => (
          <View key={r.id} style={styles.reason}>
            <View style={styles.reasonHead}>
              <Text style={styles.reasonLabel}>{r.label}</Text>
              <Text style={[styles.reasonPoints, { color: r.tone === 'good' ? '#00A83E' : r.tone === 'warn' ? '#FFDD33' : '#FF3A33' }]}>
                {r.points}/{r.maxPoints} pts
              </Text>
            </View>
            <Text style={styles.reasonDetail}>{r.detail}</Text>
            <Text style={styles.reasonValue}>
              {r.value} · {r.source}
            </Text>
            <Text style={styles.reasonChange}>↳ {r.whatWouldChange}</Text>
          </View>
        ))}

        {sellSim && (
          <View style={styles.sellBox}>
            <Text style={styles.sectionTitle}>IF YOU SELL NOW</Text>
            <Text style={styles.sellMain}>
              Selling {fmtUSD(SELL_USD)} of {facts.symbol} gets you about{' '}
              <Text style={{ color: '#00A83E', fontWeight: '800' }}>
                {sellSim.youGetUsd != null ? fmtUSD(sellSim.youGetUsd) : 'n/a'}
              </Text>{' '}
              after slippage
              {sellSim.slippagePct != null ? ` (${sellSim.slippagePct.toFixed(1)}% slip)` : ''}.
            </Text>
            <Text style={styles.sellNote}>{sellSim.note}. A live Jupiter quote replaces this estimate on the swap sheet.</Text>
            {jup && (
              <Text style={styles.sellNote}>
                Jupiter quote: {fmtUSD(jup.outUsdc)} out, {jup.priceImpactPct.toFixed(2)}% price impact.
              </Text>
            )}
          </View>
        )}

        <View style={styles.actions}>
          <Pressable style={[styles.actionBtn, styles.actionPrimary]} onPress={shareCard} disabled={sharing}>
            <SniffIcon name="share" size={18} color="#0D1217" />
            <Text style={styles.actionPrimaryText}>{sharing ? 'Making card…' : 'Share verdict card'}</Text>
          </Pressable>
          <Pressable style={styles.actionBtn} onPress={onWatch}>
            <SniffIcon name="watchlist" size={18} color="#E9F2EC" />
            <Text style={styles.actionText}>{watched ? '★ Watching — tap to remove' : 'Watch this token'}</Text>
          </Pressable>
          <Pressable
            style={styles.actionBtn}
            onPress={() => router.push({ pathname: '/alerts', params: { address: facts.address, symbol: facts.symbol } })}
          >
            <SniffIcon name="alert" size={18} color="#E9F2EC" />
            <Text style={styles.actionText}>Set an alert</Text>
          </Pressable>
          <Pressable style={styles.actionBtn} onPress={() => router.push({ pathname: '/wallet', params: { address: facts.address, symbol: facts.symbol } })}>
            <Text style={styles.actionText}>Swap with Jupiter</Text>
          </Pressable>
        </View>

        {/* Hidden capture source for the share card */}
        <View style={styles.cardHidden} ref={cardRef} collapsable={false}>
          <VerdictCard result={result} />
        </View>

        <Attribution />
        <Text style={styles.attribution}>
          Sniff is independent, not endorsed by CoinGecko · Fetched {new Date(result.fetchedAt).toLocaleTimeString()}
        </Text>
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0D1217', paddingHorizontal: 20 },
  flood: { ...StyleSheet.absoluteFill, zIndex: 0 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingRex: { position: 'absolute', top: 0 },
  loadingText: { color: '#E9F2EC', fontSize: 17, fontWeight: '700', marginTop: 230 },
  loadingSub: { color: '#B9CFC2', fontSize: 13, marginTop: 6 },
  stepLog: {
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: '#1E2E28',
    borderRadius: 12,
    padding: 12,
    marginTop: 20,
  },
  stepLine: { color: '#B9CFC2', fontSize: 12, lineHeight: 18 },
  error: { color: '#FF3A33', fontSize: 16, fontWeight: '700', marginTop: 16, textAlign: 'center' },
  errorSub: { color: '#B9CFC2', fontSize: 13, marginTop: 8, textAlign: 'center' },
  back: { color: '#A6EF5F', fontSize: 15, fontWeight: '700', paddingTop: 6 },
  reportHead: { marginTop: 12 },
  reportTitle: { fontSize: 12, color: '#B9CFC2', letterSpacing: 4, fontWeight: '700' },
  reportSub: { fontSize: 20, color: '#E9F2EC', fontWeight: '800', marginTop: 4 },
  reveal: { alignItems: 'center', marginTop: 18 },
  verdictWord: { fontSize: 40, fontWeight: '800', letterSpacing: 6, marginTop: 10 },
  rexRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, paddingHorizontal: 8 },
  rexLine: { flex: 1, color: '#DCE8DF', fontSize: 14, lineHeight: 20, fontStyle: 'italic' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  fact: { width: '48%', backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: '#1E2E28', borderRadius: 12, padding: 10 },
  factLabel: { color: '#B9CFC2', fontSize: 11, letterSpacing: 1, fontWeight: '700' },
  factValue: { color: '#E9F2EC', fontSize: 15, fontWeight: '700', marginTop: 3 },
  delta: { backgroundColor: 'rgba(166,239,95,0.06)', borderWidth: 1, borderColor: 'rgba(166,239,95,0.25)', borderRadius: 12, padding: 12, marginTop: 14 },
  deltaTitle: { color: '#A6EF5F', fontSize: 11, letterSpacing: 2, fontWeight: '800' },
  deltaText: { color: '#DCE8DF', fontSize: 13, marginTop: 5, lineHeight: 18 },
  sectionTitle: { color: '#B9CFC2', fontSize: 11, letterSpacing: 3, fontWeight: '800', marginTop: 20, marginBottom: 8 },
  reason: { backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: '#1E2E28', borderRadius: 14, padding: 13, marginBottom: 10 },
  reasonHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reasonLabel: { color: '#E9F2EC', fontSize: 15, fontWeight: '800' },
  reasonPoints: { fontSize: 13, fontWeight: '800' },
  reasonDetail: { color: '#DCE8DF', fontSize: 13, lineHeight: 19, marginTop: 6 },
  reasonValue: { color: '#00A83E', fontSize: 12, fontWeight: '700', marginTop: 6 },
  reasonChange: { color: '#B9CFC2', fontSize: 12, lineHeight: 17, marginTop: 4, fontStyle: 'italic' },
  sellBox: { backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: '#1E2E28', borderRadius: 14, padding: 14, marginTop: 6 },
  sellMain: { color: '#E9F2EC', fontSize: 15, lineHeight: 22 },
  sellNote: { color: '#B9CFC2', fontSize: 12, lineHeight: 17, marginTop: 8 },
  actions: { gap: 10, marginTop: 18 },
  actionBtn: { flexDirection: 'row', gap: 8, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: '#1E2E28', borderRadius: 14, paddingVertical: 13, alignItems: 'center', justifyContent: 'center' },
  actionPrimary: { backgroundColor: '#4BCC00', borderColor: '#4BCC00' },
  actionText: { color: '#E9F2EC', fontWeight: '700', fontSize: 14 },
  actionPrimaryText: { color: '#0D1217', fontWeight: '800', fontSize: 14 },
  primaryBtn: { backgroundColor: '#4BCC00', borderRadius: 14, paddingVertical: 13, paddingHorizontal: 24, marginTop: 18 },
  primaryText: { color: '#0D1217', fontWeight: '800', fontSize: 14 },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: '#1E2E28',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryText: { color: '#E9F2EC', fontWeight: '700', fontSize: 14 },
  cardHidden: { position: 'absolute', left: -9999, top: 0 },
  attribution: { color: '#7E938A', fontSize: 11, textAlign: 'center', marginTop: 18, lineHeight: 16 },
})
