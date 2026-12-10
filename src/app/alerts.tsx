// SNIFF — alerts that actually arrive. Not just price: alert when liquidity
// drops sharply or a large seller enters, on watched tokens. Alerts are
// checked live while the app is open (foreground polling against the SNIFF
// worker) and fire a local notification; a triggered alert is stored with the
// value that crossed the line.

import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import * as Notifications from 'expo-notifications'
import { addAlert, getAlerts, markAlertTriggered, removeAlert, type AlertItem } from '../lib/store'
import { sniffToken } from '../lib/api'
import { fmtUSD } from '../lib/format'
import { Rex } from '../components/Rex'
import { SniffIcon } from '../components/SniffIcon'
import { PUSH_LABEL, syncPushAlerts } from '../lib/push'
import Attribution from '../components/Attribution'

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
})

type Kind = AlertItem['kind']

const KIND_LABEL: Record<Kind, string> = {
  price: 'Price',
  liquidity: 'Liquidity drop',
  seller: 'Large seller',
}

export default function AlertsScreen() {
  const { address, symbol } = useLocalSearchParams<{ address?: string; symbol?: string }>()
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const [kind, setKind] = useState<Kind>('price')
  const [direction, setDirection] = useState<'above' | 'below'>('below')
  const [threshold, setThreshold] = useState('')
  const [checking, setChecking] = useState(false)
  const [checkMsg, setCheckMsg] = useState<string | null>(null)

  useEffect(() => {
    setAlerts(getAlerts())
    Notifications.requestPermissionsAsync().catch(() => undefined)
  }, [])

  useEffect(() => {
    if (kind === 'liquidity') setDirection('below')
    if (kind === 'seller') setDirection('above')
  }, [kind])

  function createAlert() {
    const t = parseFloat(threshold)
    if (!address || !symbol || Number.isNaN(t) || t <= 0) return
    const a: AlertItem = {
      id: `${address}-${kind}-${Date.now()}`,
      address,
      symbol,
      kind,
      direction,
      threshold: t,
      createdAt: new Date().toISOString(),
      triggeredAt: null,
    }
    addAlert(a)
    setAlerts(getAlerts())
    setThreshold('')
    void syncPushAlerts()
  }

  async function checkNow() {
    setChecking(true)
    setCheckMsg(null)
    try {
      const list = getAlerts()
      let fired = 0
      for (const a of list) {
        if (a.triggeredAt) continue
        const r = await sniffToken(a.address)
        let value: number | null = null
        if (a.kind === 'price') value = r.facts.priceUsd
        if (a.kind === 'liquidity') value = r.facts.liquidityUsd
        if (a.kind === 'seller') value = r.facts.sellVolume24h
        if (value == null) continue
        const crossed = a.direction === 'above' ? value >= a.threshold : value <= a.threshold
        if (crossed) {
          fired++
          markAlertTriggered(a.id, value)
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `Sniff alert: ${a.symbol}`,
              body:
                a.kind === 'price'
                  ? `${a.symbol} price ${a.direction === 'below' ? 'fell to' : 'rose to'} ${fmtUSD(value)}`
                  : a.kind === 'liquidity'
                    ? `${a.symbol} liquidity dropped to ${fmtUSD(value)}`
                    : `${a.symbol} sell volume hit ${fmtUSD(value)} in 24h`,
            },
            trigger: null,
          })
        }
      }
      setAlerts(getAlerts())
      setCheckMsg(fired > 0 ? `${fired} alert${fired > 1 ? 's' : ''} fired` : 'Checked live — nothing crossed yet')
    } catch {
      setCheckMsg('Check failed, live data unreachable right now')
    } finally {
      setChecking(false)
    }
  }

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>ALERTS</Text>
          <Text style={styles.sub}>price · liquidity drops · big sellers</Text>
        </View>
        <Rex mood="idle" size={60} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false}>
        {address && symbol && (
          <View style={styles.create}>
            <Text style={styles.createTitle}>NEW ALERT — {symbol}</Text>
            <View style={styles.kindRow}>
              {(['price', 'liquidity', 'seller'] as Kind[]).map((k) => (
                <Pressable key={k} style={[styles.kindBtn, kind === k && styles.kindBtnActive]} onPress={() => setKind(k)}>
                  <Text style={[styles.kindText, kind === k && styles.kindTextActive]}>{KIND_LABEL[k]}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.dirRow}>
              <Pressable
                style={[styles.dirBtn, direction === 'below' && styles.dirBtnActive]}
                onPress={() => setDirection('below')}
              >
                <Text style={styles.dirText}>falls below</Text>
              </Pressable>
              <Pressable
                style={[styles.dirBtn, direction === 'above' && styles.dirBtnActive]}
                onPress={() => setDirection('above')}
              >
                <Text style={styles.dirText}>rises above</Text>
              </Pressable>
            </View>
            <TextInput
              style={styles.input}
              placeholder={kind === 'price' ? 'Price in USD, e.g. 0.05' : kind === 'liquidity' ? 'Liquidity in USD, e.g. 50000' : 'Sell volume in USD, e.g. 100000'}
              placeholderTextColor="#7E938A"
              value={threshold}
              onChangeText={setThreshold}
              keyboardType="decimal-pad"
            />
            <Pressable style={styles.createBtn} onPress={createAlert}>
              <SniffIcon name="alert" size={18} color="#0D1217" />
              <Text style={styles.createBtnText}>Set alert</Text>
            </Pressable>
            <Text style={styles.hint}>{PUSH_LABEL}</Text>
          </View>
        )}

        <Pressable style={styles.checkBtn} onPress={checkNow} disabled={checking}>
          {checking ? <ActivityIndicator color="#0D1217" /> : <Text style={styles.checkText}>Check all alerts now</Text>}
        </Pressable>
        {checkMsg && <Text style={styles.checkMsg}>{checkMsg}</Text>}

        {alerts.length === 0 ? (
          <Text style={styles.empty}>No alerts yet. Sniff a token first, then set one from its verdict screen.</Text>
        ) : (
          alerts.map((a) => (
            <View key={a.id} style={[styles.alertRow, a.triggeredAt ? styles.alertFired : undefined]}>
              <View style={styles.main}>
                <Text style={styles.alertTitle}>
                  {a.symbol} · {KIND_LABEL[a.kind]} {a.direction === 'below' ? 'below' : 'above'} {fmtUSD(a.threshold)}
                </Text>
                <Text style={styles.alertMeta}>
                  {a.triggeredAt
                    ? `Fired ${new Date(a.triggeredAt).toLocaleString()} at ${a.lastValue != null ? fmtUSD(a.lastValue) : 'n/a'}`
                    : `Set ${new Date(a.createdAt).toLocaleDateString()} · waiting`}
                </Text>
              </View>
              <Pressable onPress={() => { removeAlert(a.id); setAlerts(getAlerts()); void syncPushAlerts() }}>
                <Text style={styles.remove}>Remove</Text>
              </Pressable>
            </View>
          ))
        )}
        <Attribution />
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0D1217', paddingHorizontal: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 },
  title: { fontSize: 28, fontWeight: '800', color: '#E9F2EC', letterSpacing: 4 },
  sub: { fontSize: 12, color: '#B9CFC2', marginTop: 2 },
  create: { backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: '#1E2E28', borderRadius: 16, padding: 14, marginTop: 14 },
  createTitle: { color: '#E9F2EC', fontSize: 14, fontWeight: '800', letterSpacing: 1 },
  kindRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  kindBtn: { flex: 1, borderWidth: 1, borderColor: '#1E2E28', borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  kindBtnActive: { backgroundColor: '#4BCC00', borderColor: '#4BCC00' },
  kindText: { color: '#DCE8DF', fontSize: 12, fontWeight: '700' },
  kindTextActive: { color: '#0D1217' },
  dirRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  dirBtn: { flex: 1, borderWidth: 1, borderColor: '#1E2E28', borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  dirBtnActive: { backgroundColor: 'rgba(255,255,255,0.06)' },
  dirText: { color: '#DCE8DF', fontSize: 12, fontWeight: '700' },
  input: { backgroundColor: '#0D1217', borderWidth: 1, borderColor: '#1E2E28', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, color: '#E9F2EC', fontSize: 14, marginTop: 10 },
  createBtn: { flexDirection: 'row', gap: 8, backgroundColor: '#4BCC00', borderRadius: 12, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  createBtnText: { color: '#0D1217', fontWeight: '800', fontSize: 14 },
  hint: { color: '#B9CFC2', fontSize: 11, lineHeight: 16, marginTop: 10 },
  checkBtn: { backgroundColor: '#4BCC00', borderRadius: 14, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  checkText: { color: '#0D1217', fontWeight: '800', fontSize: 14 },
  checkMsg: { color: '#B9CFC2', fontSize: 12, textAlign: 'center', marginTop: 8 },
  empty: { color: '#B9CFC2', textAlign: 'center', lineHeight: 20, marginTop: 24, paddingHorizontal: 20 },
  alertRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: '#1E2E28', borderRadius: 14, padding: 13, marginTop: 10 },
  alertFired: { borderColor: '#FF3A33' },
  main: { flex: 1 },
  alertTitle: { color: '#E9F2EC', fontSize: 14, fontWeight: '700' },
  alertMeta: { color: '#B9CFC2', fontSize: 12, marginTop: 4 },
  remove: { color: '#FF3A33', fontWeight: '700', fontSize: 13 },
  attribution: { color: '#7E938A', fontSize: 11, textAlign: 'center', marginTop: 16, lineHeight: 16 },
})
