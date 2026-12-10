// SNIFF — watchlist. Watched tokens with their last sniff verdict, plus
// live re-sniff on tap. Alert badges show when a watched token triggered.

import { useCallback, useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, useFocusEffect } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getAlerts, getWatchlist, type WatchItem } from '../lib/store'
import { Rex } from '../components/Rex'
import Attribution from '../components/Attribution'

export default function WatchlistScreen() {
  const [items, setItems] = useState<WatchItem[]>([])
  const [triggered, setTriggered] = useState<Set<string>>(new Set())

  const load = useCallback(() => {
    setItems(getWatchlist())
    setTriggered(new Set(getAlerts().filter((a) => a.triggeredAt).map((a) => a.address)))
  }, [])

  useFocusEffect(load)

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>WATCHLIST</Text>
          <Text style={styles.sub}>tokens you asked Rex to keep an eye on</Text>
        </View>
        <Rex mood="idle" size={60} />
      </View>
      {items.length === 0 ? (
        <View style={styles.empty}>
          <Rex mood="idle" size={110} />
          <Text style={styles.emptyText}>Nothing watched yet. Sniff a token, then tap “Watch this token”.</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {items.map((w) => (
            <Pressable
              key={w.address}
              style={styles.row}
              onPress={() => router.push({ pathname: '/verdict', params: { address: w.address } })}
            >
              <View style={styles.main}>
                <Text style={styles.symbol}>
                  {w.symbol} <Text style={styles.name}>· {w.name}</Text>
                </Text>
                <Text style={styles.meta}>Added {new Date(w.addedAt).toLocaleDateString()}</Text>
              </View>
              {triggered.has(w.address) && <Text style={styles.badge}>ALERT</Text>}
              <View style={styles.scoreWrap}>
                <Text style={[styles.score, { color: w.verdict === 'SAFE' ? '#00A83E' : w.verdict === 'CAUTION' ? '#FFDD33' : '#FF3A33' }]}>
                  {w.score}
                </Text>
                <Text style={styles.verdict}>{w.verdict}</Text>
              </View>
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
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyText: { color: '#B9CFC2', textAlign: 'center', lineHeight: 20, marginTop: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: '#1E2E28',
    borderRadius: 16,
    padding: 13,
    marginTop: 10,
  },
  main: { flex: 1 },
  symbol: { fontSize: 16, fontWeight: '800', color: '#E9F2EC' },
  name: { fontSize: 12, fontWeight: '600', color: '#B9CFC2' },
  meta: { color: '#B9CFC2', fontSize: 12, marginTop: 4 },
  badge: { backgroundColor: '#FF3A33', color: '#FFFFFF', fontSize: 10, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  scoreWrap: { alignItems: 'flex-end' },
  score: { fontSize: 24, fontWeight: '800' },
  verdict: { color: '#B9CFC2', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  attribution: { color: '#7E938A', fontSize: 11, textAlign: 'center', marginTop: 16, lineHeight: 16 },
})
