// Shareable verdict card — designed for X. Score, verdict, top 3 reasons,
// QR to the token on GeckoTerminal, attribution. Captured with ViewShot by
// the verdict screen and shared via the OS share sheet.

import { StyleSheet, Text, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import type { SniffResult } from '../lib/sniff'
import { verdictColor } from '../lib/sniff'
import { fmtUSD } from '../lib/format'
import { Rex } from './Rex'
import Attribution from './Attribution'

interface VerdictCardProps {
  result: SniffResult
}

export function VerdictCard({ result }: VerdictCardProps) {
  const { facts, score, verdict, reasons } = result
  const color = verdictColor(verdict)
  const top = reasons
    .slice()
    .sort((a, b) => Math.abs(b.points - b.maxPoints) - Math.abs(a.points - a.maxPoints))
    .slice(0, 3)
  const gtUrl = `https://www.geckoterminal.com/solana/tokens/${facts.address}`

  return (
    <View style={styles.card} collapsable={false}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.brand}>SNIFF</Text>
          <Text style={styles.brandSub}>SCAN BEFORE YOU BUY</Text>
        </View>
        <Rex mood={verdict === 'SAFE' ? 'safe' : verdict === 'CAUTION' ? 'caution' : 'danger'} size={72} />
      </View>
      <Text style={styles.symbol}>
        {facts.symbol} <Text style={styles.name}>· {facts.name}</Text>
      </Text>
      <View style={styles.scoreRow}>
        <Text style={[styles.score, { color }]}>{score}</Text>
        <View>
          <Text style={[styles.verdict, { color }]}>{verdict}</Text>
          <Text style={styles.price}>
            {facts.priceUsd != null ? fmtUSD(facts.priceUsd) : 'price n/a'}
            {facts.liquidityUsd != null ? ` · ${fmtUSD(facts.liquidityUsd)} liq` : ''}
          </Text>
        </View>
      </View>
      <View style={styles.reasons}>
        {top.map((r) => (
          <Text key={r.id} style={styles.reason} numberOfLines={2}>
            <Text style={{ color: r.tone === 'good' ? '#00A83E' : r.tone === 'warn' ? '#FFDD33' : '#FF3A33' }}>
              {r.tone === 'good' ? '● ' : r.tone === 'warn' ? '● ' : '● '}
            </Text>
            {r.label}: {r.detail}
          </Text>
        ))}
      </View>
      <View style={styles.bottomRow}>
        <View style={styles.qrWrap}>
          <QRCode value={gtUrl} size={76} backgroundColor="#FFFFFF" color="#0D1217" />
        </View>
        <View style={styles.attr}>
          <Attribution compact />
          <Text style={styles.attrSmall}>Sniff is independent, not endorsed by CoinGecko</Text>
          <Text style={styles.attrSmall}>sniff · seeker · solana</Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    width: 360,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1E2E28',
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  brand: { fontSize: 30, fontWeight: '800', color: '#E9F2EC', letterSpacing: 6 },
  brandSub: { fontSize: 10, color: '#B9CFC2', letterSpacing: 3, marginTop: 2, fontWeight: '700' },
  symbol: { fontSize: 22, fontWeight: '800', color: '#E9F2EC', marginTop: 8 },
  name: { fontSize: 15, fontWeight: '600', color: '#B9CFC2' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 },
  score: { fontSize: 64, fontWeight: '800', lineHeight: 64 },
  verdict: { fontSize: 26, fontWeight: '800', letterSpacing: 2 },
  price: { fontSize: 13, color: '#DCE8DF', marginTop: 2 },
  reasons: { marginTop: 14, gap: 8 },
  reason: { fontSize: 13, color: '#DCE8DF', lineHeight: 18 },
  bottomRow: { flexDirection: 'row', gap: 14, marginTop: 16, alignItems: 'center' },
  qrWrap: { backgroundColor: '#FFFFFF', padding: 6, borderRadius: 10 },
  attr: { flex: 1, gap: 3 },
  attrText: { fontSize: 11, color: '#DCE8DF', fontWeight: '600' },
  attrSmall: { fontSize: 10, color: '#B9CFC2' },
})
