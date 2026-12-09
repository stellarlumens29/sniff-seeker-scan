// SNIFF — trending tokens feed (live from the SNIFF worker). Tap to sniff.

import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { trendingTokens, type TrendingToken } from '../lib/api'
import { fmtPct, fmtUSD } from '../lib/format'
import { Rex } from '../components/Rex'

export default function TrendingScreen() {
  const [tokens, setTokens] = useState<TrendingToken[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    ;(async () => {
      try {
        setTokens(await trendingTokens())
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load trending tokens')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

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
          <ActivityIndicator color="#00E887" size="large" />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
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
              <Text style={[styles.change, { color: (t.priceChange24h ?? 0) >= 0 ? '#00E887' : '#FF4D5E' }]}>
                {fmtPct(t.priceChange24h)}
              </Text>
            </Pressable>
          ))}
          <Text style={styles.attribution}>Price data by CoinGecko · On-chain data powered by GeckoTerminal</Text>
          <View style={{ height: 24 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#01040A', paddingHorizontal: 18 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 },
  title: { fontSize: 28, fontWeight: '800', color: '#EFFFF6', letterSpacing: 4 },
  sub: { fontSize: 12, color: '#8FB8A8', marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  error: { color: '#FF4D5E', textAlign: 'center', lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#04263E', borderWidth: 1, borderColor: '#0D4A6E', borderRadius: 16, padding: 13, marginTop: 10 },
  rank: { color: '#8FB8A8', fontSize: 13, fontWeight: '800', width: 30 },
  main: { flex: 1 },
  symbol: { fontSize: 15, fontWeight: '800', color: '#EFFFF6' },
  meta: { color: '#8FB8A8', fontSize: 12, marginTop: 3 },
  change: { fontSize: 14, fontWeight: '800' },
  attribution: { color: '#5F8577', fontSize: 11, textAlign: 'center', marginTop: 16, lineHeight: 16 },
})
