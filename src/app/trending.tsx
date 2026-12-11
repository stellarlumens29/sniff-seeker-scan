// SNIFF — trending tokens feed (live from the SNIFF worker). Tap to sniff.

import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { trendingTokens, type TrendingToken } from '../lib/api'
import { fmtPct, fmtUSD } from '../lib/format'
import { Rex } from '../components/Rex'
import Attribution from '../components/Attribution'

export default function TrendingScreen() {
  const [tokens, setTokens] = useState<TrendingToken[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Fetches go through getJson (15s timeout) — a slow connection fails
  // fast with a visible error + retry instead of hanging on the spinner
  // forever with no way out (that is what made this button look "dead"
  // on v3.1: the fetch hung, the screen showed a bare spinner).
  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setTokens(await trendingTokens())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load trending tokens')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>TRENDING</Text>
          <Text style={styles.sub}>what the chain is talking about right now</Text>
        </View>
        <Rex mood="idle" size={60} />
      </View>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#4BCC00" size="large" />
          <Text style={styles.loadingText}>Rex is listening…</Text>
          <Text style={styles.loadingSub}>Taking a while? Your connection may be slow.</Text>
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
          <Pressable style={styles.secondaryBtn} onPress={() => router.push('/')}>
            <Text style={styles.secondaryText}>Back to scan</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {tokens.map((t, i) => (
            <Pressable
              key={t.address + i}
              style={styles.row}
              onPress={() => router.push({ pathname: '/verdict', params: { address: t.address } })}
            >
              <Text style={styles.rank}>#{i + 1}</Text>
              <View style={styles.main}>
                <Text style={styles.symbol}>{t.name || t.address.slice(0, 8)}</Text>
                <Text style={styles.meta}>
                  {t.priceUsd != null ? fmtUSD(t.priceUsd) : 'n/a'} · vol {t.volume24hUsd != null ? fmtUSD(t.volume24hUsd) : 'n/a'}
                  {t.liquidityUsd != null ? ` · ${fmtUSD(t.liquidityUsd)} liq` : ''}
                </Text>
              </View>
              <Text style={[styles.change, { color: (t.priceChange24h ?? 0) >= 0 ? '#00A83E' : '#FF3A33' }]}>
                {fmtPct(t.priceChange24h)}
              </Text>
            </Pressable>
          ))}
          <Attribution />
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
  loadingText: { color: '#B9CFC2', marginTop: 14, textAlign: 'center' },
  loadingSub: { color: '#7E938A', fontSize: 12, marginTop: 6, textAlign: 'center' },
  error: { color: '#FF3A33', textAlign: 'center', lineHeight: 20 },
  retry: { backgroundColor: '#4BCC00', borderRadius: 12, paddingVertical: 11, paddingHorizontal: 22, marginTop: 16 },
  retryText: { color: '#0D1217', fontWeight: '800' },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: '#1E2E28',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 22,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryText: { color: '#E9F2EC', fontWeight: '700', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: '#1E2E28', borderRadius: 16, padding: 13, marginTop: 10 },
  rank: { color: '#B9CFC2', fontSize: 13, fontWeight: '800', width: 30 },
  main: { flex: 1 },
  symbol: { fontSize: 15, fontWeight: '800', color: '#E9F2EC' },
  meta: { color: '#B9CFC2', fontSize: 12, marginTop: 3 },
  change: { fontSize: 14, fontWeight: '800' },
  attribution: { color: '#7E938A', fontSize: 11, textAlign: 'center', marginTop: 16, lineHeight: 16 },
})
