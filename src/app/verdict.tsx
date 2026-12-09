// SNIFF — verdict screen. The dramatic reveal.
// Rex reads the chain (sonar trail), then the score counts up while the
// screen floods green / amber / red and the phone pulses. Every reason shows
// its live number and its source, plus what would change the score. Sell
// simulation, Jupiter quote, watch / alert / share actions.

import { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { captureRef } from 'react-native-view-shot'
import { SafeAreaView } from 'react-native-safe-area-context'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { Rex, rexLine } from '../components/Rex'
import { SonarRings } from '../components/SonarRing'
import { ScoreRing } from '../components/ScoreRing'
import { VerdictCard } from '../components/VerdictCard'
import { jupiterSellQuoteExact, sniffToken } from '../lib/api'
import { estimateSellFromPool, verdictColor, type SniffResult } from '../lib/sniff'
import { fmtAge, fmtPct, fmtUSD, shortAddress } from '../lib/format'
import { addHistory, addVerdictSnapshot, getVerdictHistory, isWatched, toggleWatch, type WatchItem } from '../lib/store'

const SELL_USD = 1000

export default function VerdictScreen() {
  const { address } = useLocalSearchParams<{ address: string }>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<SniffResult | null>(null)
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
      try {
        const r = await sniffToken(address)
        if (!alive) return
        setResult(r)
        setWatched(isWatched(address))
        addHistory({
          address,
          symbol: r.facts.symbol,
          name: r.facts.name,
          image: r.facts.image,
          score: r.score,
          verdict: r.verdict,
          scannedAt: new Date().toISOString(),
        })
        addVerdictSnapshot(address, {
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
  }, [address, flood])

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

  const prev = useMemo(() => getVerdictHistory(address).slice(1, 2)[0], [address, result])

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
          <ActivityIndicator color="#00E887" style={{ marginTop: 18 }} />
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
          <Text style={styles.errorSub}>Rex could not find {shortAddress(address)} on CoinGecko.</Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.back()}>
            <Text style={styles.primaryText}>Back to scan</Text>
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
      address,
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
            {facts.name} · {shortAddress(address)}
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
              <Text style={[styles.reasonPoints, { color: r.tone === 'good' ? '#00E887' : r.tone === 'warn' ? '#FFB020' : '#FF4D5E' }]}>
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
              <Text style={{ color: '#00E887', fontWeight: '800' }}>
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
            <Text style={styles.actionPrimaryText}>{sharing ? 'Making card…' : 'Share verdict card'}</Text>
          </Pressable>
          <Pressable style={styles.actionBtn} onPress={onWatch}>
            <Text style={styles.actionText}>{watched ? '★ Watching — tap to remove' : 'Watch this token'}</Text>
          </Pressable>
          <Pressable
            style={styles.actionBtn}
            onPress={() => router.push({ pathname: '/alerts', params: { address, symbol: facts.symbol } })}
          >
            <Text style={styles.actionText}>Set an alert</Text>
          </Pressable>
          <Pressable style={styles.actionBtn} onPress={() => router.push({ pathname: '/wallet', params: { address, symbol: facts.symbol } })}>
            <Text style={styles.actionText}>Swap with Jupiter</Text>
          </Pressable>
        </View>

        {/* Hidden capture source for the share card */}
        <View style={styles.cardHidden} ref={cardRef} collapsable={false}>
          <VerdictCard result={result} />
        </View>

        <Text style={styles.attribution}>
          Price data by CoinGecko · On-chain data powered by GeckoTerminal{'\n'}Sniff is independent, not endorsed by
          CoinGecko · Fetched {new Date(result.fetchedAt).toLocaleTimeString()}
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
  page: { flex: 1, backgroundColor: '#01040A', paddingHorizontal: 18 },
  flood: { ...StyleSheet.absoluteFill, zIndex: 0 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingRex: { position: 'absolute', top: 0 },
  loadingText: { color: '#EFFFF6', fontSize: 17, fontWeight: '700', marginTop: 230 },
  loadingSub: { color: '#8FB8A8', fontSize: 13, marginTop: 6 },
  error: { color: '#FF4D5E', fontSize: 16, fontWeight: '700', marginTop: 16, textAlign: 'center' },
  errorSub: { color: '#8FB8A8', fontSize: 13, marginTop: 8, textAlign: 'center' },
  back: { color: '#00E887', fontSize: 15, fontWeight: '700', paddingTop: 6 },
  reportHead: { marginTop: 12 },
  reportTitle: { fontSize: 12, color: '#8FB8A8', letterSpacing: 4, fontWeight: '700' },
  reportSub: { fontSize: 20, color: '#EFFFF6', fontWeight: '800', marginTop: 4 },
  reveal: { alignItems: 'center', marginTop: 18 },
  verdictWord: { fontSize: 40, fontWeight: '800', letterSpacing: 6, marginTop: 10 },
  rexRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, paddingHorizontal: 8 },
  rexLine: { flex: 1, color: '#DFF7EC', fontSize: 14, lineHeight: 20, fontStyle: 'italic' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  fact: { width: '48%', backgroundColor: '#04263E', borderWidth: 1, borderColor: '#0D4A6E', borderRadius: 12, padding: 10 },
  factLabel: { color: '#8FB8A8', fontSize: 11, letterSpacing: 1, fontWeight: '700' },
  factValue: { color: '#EFFFF6', fontSize: 15, fontWeight: '700', marginTop: 3 },
  delta: { backgroundColor: '#0D2B1E', borderWidth: 1, borderColor: '#00E887', borderRadius: 12, padding: 12, marginTop: 14 },
  deltaTitle: { color: '#00E887', fontSize: 11, letterSpacing: 2, fontWeight: '800' },
  deltaText: { color: '#DFF7EC', fontSize: 13, marginTop: 5, lineHeight: 18 },
  sectionTitle: { color: '#8FB8A8', fontSize: 11, letterSpacing: 3, fontWeight: '800', marginTop: 20, marginBottom: 8 },
  reason: { backgroundColor: '#04263E', borderWidth: 1, borderColor: '#0D4A6E', borderRadius: 14, padding: 13, marginBottom: 10 },
  reasonHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reasonLabel: { color: '#EFFFF6', fontSize: 15, fontWeight: '800' },
  reasonPoints: { fontSize: 13, fontWeight: '800' },
  reasonDetail: { color: '#DFF7EC', fontSize: 13, lineHeight: 19, marginTop: 6 },
  reasonValue: { color: '#00E887', fontSize: 12, fontWeight: '700', marginTop: 6 },
  reasonChange: { color: '#8FB8A8', fontSize: 12, lineHeight: 17, marginTop: 4, fontStyle: 'italic' },
  sellBox: { backgroundColor: '#04263E', borderWidth: 1, borderColor: '#0D4A6E', borderRadius: 14, padding: 14, marginTop: 6 },
  sellMain: { color: '#EFFFF6', fontSize: 15, lineHeight: 22 },
  sellNote: { color: '#8FB8A8', fontSize: 12, lineHeight: 17, marginTop: 8 },
  actions: { gap: 10, marginTop: 18 },
  actionBtn: { backgroundColor: '#04263E', borderWidth: 1, borderColor: '#0D4A6E', borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  actionPrimary: { backgroundColor: '#00E887', borderColor: '#00E887' },
  actionText: { color: '#EFFFF6', fontWeight: '700', fontSize: 14 },
  actionPrimaryText: { color: '#01040A', fontWeight: '800', fontSize: 14 },
  primaryBtn: { backgroundColor: '#00E887', borderRadius: 14, paddingVertical: 13, paddingHorizontal: 24, marginTop: 18 },
  primaryText: { color: '#01040A', fontWeight: '800', fontSize: 14 },
  cardHidden: { position: 'absolute', left: -9999, top: 0 },
  attribution: { color: '#5F8577', fontSize: 11, textAlign: 'center', marginTop: 18, lineHeight: 16 },
})
