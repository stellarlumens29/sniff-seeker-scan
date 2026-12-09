// SNIFF — Death Watch feed. The tokens closest to dying, from the live
// ABYSS worker's Death Watch endpoint (same death-risk math: volume collapse
// vs own 7-day baseline, fading days, weekly price fall, thin liquidity).
// Tokens visually sink and fade as their death score rises — the deeper the
// score, the deeper they sink.

import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { deathWatch, type DeathWatchRow } from '../lib/api'
import { fmtUSD, fmtPct } from '../lib/format'
import { Rex } from '../components/Rex'

function deathColor(score: number): string {
  return score >= 80 ? '#FF4D5E' : score >= 60 ? '#FF8A3D' : score >= 40 ? '#FFB020' : '#00E887'
}

export default function DeathWatchScreen() {
  const [rows, setRows] = useState<DeathWatchRow[]>([])
  const [note, setNote] = useState('')
  const [fetchedAt, setFetchedAt] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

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

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>DEATH WATCH</Text>
          <Text style={styles.sub}>tokens closest to dying — live from CoinGecko</Text>
        </View>
        <Rex mood="caution" size={60} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#00E887" size="large" />
          <Text style={styles.centerText}>Rex is listening for fading heartbeats…</Text>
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
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} tintColor="#00E887" />}
        >
          {rows.map((r, i) => {
            const sink = Math.min(1, r.deathScore / 100)
            return (
              <Pressable
                key={r.id}
                style={[styles.row, { opacity: 1 - sink * 0.45, transform: [{ translateY: sink * 10 }] }]}
                onPress={() => router.push({ pathname: '/verdict', params: { address: r.id } })}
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
          <Text style={styles.attribution}>
            Price data by CoinGecko · On-chain data powered by GeckoTerminal{'\n'}
            Fetched {fetchedAt ? new Date(fetchedAt).toLocaleTimeString() : ''}
          </Text>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  centerText: { color: '#8FB8A8', marginTop: 14, textAlign: 'center' },
  error: { color: '#FF4D5E', textAlign: 'center', lineHeight: 20 },
  retry: { backgroundColor: '#00E887', borderRadius: 12, paddingVertical: 11, paddingHorizontal: 22, marginTop: 16 },
  retryText: { color: '#01040A', fontWeight: '800' },
  row: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#04263E',
    borderWidth: 1,
    borderColor: '#0D4A6E',
    borderRadius: 16,
    padding: 13,
    marginTop: 10,
  },
  rankWrap: { alignItems: 'center', width: 30 },
  rank: { color: '#8FB8A8', fontSize: 12, fontWeight: '800' },
  depthBar: { width: 4, borderRadius: 2, marginTop: 6 },
  main: { flex: 1 },
  symbol: { fontSize: 16, fontWeight: '800', color: '#EFFFF6' },
  name: { fontSize: 12, fontWeight: '600', color: '#8FB8A8' },
  reason: { color: '#DFF7EC', fontSize: 13, lineHeight: 18, marginTop: 4 },
  meta: { color: '#8FB8A8', fontSize: 12, marginTop: 6 },
  scoreWrap: { alignItems: 'flex-end', justifyContent: 'flex-start' },
  score: { fontSize: 26, fontWeight: '800' },
  word: { color: '#8FB8A8', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  note: { color: '#5F8577', fontSize: 11, lineHeight: 16, marginTop: 14 },
  attribution: { color: '#5F8577', fontSize: 11, textAlign: 'center', marginTop: 10, lineHeight: 16 },
})
