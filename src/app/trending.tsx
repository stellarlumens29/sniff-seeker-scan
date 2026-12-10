// SNIFF — trending tokens feed (live from the SNIFF worker). Tap to sniff.

import { useEffect, useState } from 'react'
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
          <ActivityIndicator color="#4BCC00" size="large" />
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  error: { color: '#FF3A33', textAlign: 'center', lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: '#1E2E28', borderRadius: 16, padding: 13, marginTop: 10 },
  rank: { color: '#B9CFC2', fontSize: 13, fontWeight: '800', width: 30 },
  main: { flex: 1 },
  symbol: { fontSize: 15, fontWeight: '800', color: '#E9F2EC' },
  meta: { color: '#B9CFC2', fontSize: 12, marginTop: 3 },
  change: { fontSize: 14, fontWeight: '800' },
  attribution: { color: '#7E938A', fontSize: 11, textAlign: 'center', marginTop: 16, lineHeight: 16 },
})
