// SNIFF — scan history. Every token sniffed, newest first, tap to re-sniff.

import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { clearHistory, getHistory, type HistoryItem } from '../lib/store'
import { Rex } from '../components/Rex'
import { timeAgo } from '../lib/format'
import Attribution from '../components/Attribution'

export default function HistoryScreen() {
  const [items, setItems] = useState<HistoryItem[]>([])
  const load = useCallback(() => setItems(getHistory()), [])
  useFocusEffect(load)

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>HISTORY</Text>
          <Text style={styles.sub}>every token you sniffed</Text>
        </View>
        <Rex mood="idle" size={60} />
      </View>
      {items.length === 0 ? (
        <View style={styles.empty}>
          <Rex mood="idle" size={110} />
          <Text style={styles.emptyText}>No sniffs yet. Your scans land here.</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {items.map((h) => (
            <Pressable
              key={h.address + h.scannedAt}
              style={styles.row}
              onPress={() => router.push({ pathname: '/verdict', params: { address: h.address } })}
            >
              <View style={styles.main}>
                <Text style={styles.symbol}>
                  {h.symbol} <Text style={styles.name}>· {h.name}</Text>
                </Text>
                <Text style={styles.meta}>{timeAgo(h.scannedAt)}</Text>
              </View>
              <View style={styles.scoreWrap}>
                <Text style={[styles.score, { color: h.verdict === 'SAFE' ? '#00A83E' : h.verdict === 'CAUTION' ? '#FFDD33' : '#FF3A33' }]}>
                  {h.score}
                </Text>
                <Text style={styles.verdict}>{h.verdict}</Text>
              </View>
            </Pressable>
          ))}
          <Pressable
            style={styles.clear}
            onPress={() => {
              clearHistory()
              load()
            }}
          >
            <Text style={styles.clearText}>Clear history</Text>
          </Pressable>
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
  scoreWrap: { alignItems: 'flex-end' },
  score: { fontSize: 24, fontWeight: '800' },
  verdict: { color: '#B9CFC2', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  clear: { alignItems: 'center', paddingVertical: 14, marginTop: 8 },
  clearText: { color: '#FF3A33', fontWeight: '700' },
})
