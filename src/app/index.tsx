// SNIFF — home / scan screen. The heart of the app.
// Camera viewfinder with sonar pulse rings, Rex on the hunt, and three ways
// in: live QR scan, scan from gallery / screenshot, paste an address, or
// search by name or symbol. No dog anywhere: Rex the gecko does the sniffing.

import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import * as ImagePicker from 'expo-image-picker'
import * as ImageManipulator from 'expo-image-manipulator'
import { Buffer } from 'buffer'
import jsQR from 'jsqr'
import jpeg from 'jpeg-js'
import { router } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Rex, rexLine } from '../components/Rex'
import { SonarRings } from '../components/SonarRing'
import { isSolanaAddress, searchTokens, type SearchHit } from '../lib/api'
import { getHistory } from '../lib/store'
import { fmtUSD } from '../lib/format'

function extractAddress(text: string): string | null {
  const m = text.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/)
  return m && isSolanaAddress(m[0]) ? m[0] : null
}

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions()
  const [scanning, setScanning] = useState(true)
  const [busy, setBusy] = useState(false)
  const [pasted, setPasted] = useState('')
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<SearchHit[]>([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recent, setRecent] = useState(getHistory().slice(0, 3))
  const scannedRef = useRef(false)
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!permission?.granted) requestPermission()
  }, [permission, requestPermission])

  const go = useCallback((address: string) => {
    if (scannedRef.current) return
    scannedRef.current = true
    setScanning(false)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
    router.push({ pathname: '/verdict', params: { address } })
    setTimeout(() => {
      scannedRef.current = false
      setScanning(true)
    }, 1200)
  }, [])

  const onBarcode = useCallback(
    ({ data }: { data: string }) => {
      const address = extractAddress(data)
      if (address) go(address)
    },
    [go],
  )

  async function scanFromGallery() {
    setError(null)
    setBusy(true)
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
      })
      if (res.canceled) return
      const asset = res.assets[0]
      const small = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: 900 } }],
        { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG, base64: true },
      )
      if (!small.base64) throw new Error('Could not read that image')
      const decoded = jpeg.decode(Buffer.from(small.base64, 'base64'), { maxMemoryUsageInMB: 512 })
      const code = jsQR(new Uint8ClampedArray(decoded.data), decoded.width, decoded.height)
      if (!code) {
        setError('No QR code found in that image. Try a clearer screenshot.')
        return
      }
      const address = extractAddress(code.data)
      if (!address) {
        setError('That QR code does not hold a Solana token address.')
        return
      }
      go(address)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gallery scan failed')
    } finally {
      setBusy(false)
    }
  }

  function submitPasted() {
    const address = extractAddress(pasted)
    if (!address) {
      setError('That does not look like a Solana token address.')
      return
    }
    setError(null)
    go(address)
  }

  function onQueryChange(text: string) {
    setQuery(text)
    if (searchTimer.current) clearTimeout(searchTimer.current)
    if (text.trim().length < 2) {
      setHits([])
      return
    }
    searchTimer.current = setTimeout(async () => {
      setSearching(true)
      try {
        setHits(await searchTokens(text.trim()))
      } catch {
        setHits([])
      } finally {
        setSearching(false)
      }
    }, 400)
  }

  const cameraReady = permission?.granted

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>SNIFF</Text>
          <Text style={styles.tagline}>scan before you buy</Text>
        </View>
        <Rex mood="idle" size={64} />
      </View>

      <View style={styles.viewfinder}>
        {cameraReady ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={scanning && !busy ? onBarcode : undefined}
          />
        ) : (
          <View style={styles.noCam}>
            <Text style={styles.noCamText}>Camera permission needed to scan.{'\n'}Paste an address below instead.</Text>
          </View>
        )}
        <View style={styles.scanOverlay} pointerEvents="none">
          <SonarRings size={240} />
          <View style={styles.frame} />
          <Text style={styles.scanHint}>Point the lens at a token QR</Text>
        </View>
      </View>

      <Text style={styles.rexLine}>{rexLine('idle')}</Text>

      <View style={styles.row}>
        <Pressable style={styles.secondaryBtn} onPress={scanFromGallery} disabled={busy}>
          {busy ? <ActivityIndicator color="#00E887" /> : <Text style={styles.secondaryText}>Scan from gallery</Text>}
        </Pressable>
        <Pressable style={styles.secondaryBtn} onPress={() => router.push('/trending')}>
          <Text style={styles.secondaryText}>Trending</Text>
        </Pressable>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Paste a token address"
          placeholderTextColor="#5F8577"
          value={pasted}
          onChangeText={setPasted}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={submitPasted}
        />
        <Pressable style={styles.goBtn} onPress={submitPasted}>
          <Text style={styles.goText}>SNIFF</Text>
        </Pressable>
      </View>

      <TextInput
        style={styles.searchInput}
        placeholder="Search a token by name or symbol"
        placeholderTextColor="#5F8577"
        value={query}
        onChangeText={onQueryChange}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {searching && <ActivityIndicator color="#00E887" style={{ marginTop: 8 }} />}
      {hits.map((h) => (
        <Pressable key={h.address} style={styles.hit} onPress={() => go(h.address)}>
          <Text style={styles.hitSymbol}>{h.symbol || '???'}</Text>
          <Text style={styles.hitName} numberOfLines={1}>
            {h.name}
          </Text>
          <Text style={styles.hitMeta}>
            {h.priceUsd != null ? fmtUSD(h.priceUsd) : ''} {h.liquidityUsd != null ? `· ${fmtUSD(h.liquidityUsd)} liq` : ''}
          </Text>
        </Pressable>
      ))}

      {error && <Text style={styles.error}>{error}</Text>}

      {recent.length > 0 && (
        <View style={styles.recent}>
          <Text style={styles.recentTitle}>RECENT SNIFFS</Text>
          {recent.map((h) => (
            <Pressable key={h.address} style={styles.hit} onPress={() => go(h.address)}>
              <Text style={styles.hitSymbol}>{h.symbol}</Text>
              <Text style={styles.hitName}>{h.name}</Text>
              <Text style={[styles.hitMeta, { color: h.verdict === 'SAFE' ? '#00E887' : h.verdict === 'CAUTION' ? '#FFB020' : '#FF4D5E' }]}>
                {h.score} · {h.verdict}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <Text style={styles.attribution}>Price data by CoinGecko · On-chain data powered by GeckoTerminal</Text>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#01040A', paddingHorizontal: 18 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 },
  brand: { fontSize: 34, fontWeight: '800', color: '#EFFFF6', letterSpacing: 8 },
  tagline: { fontSize: 12, color: '#8FB8A8', letterSpacing: 2, marginTop: 2 },
  viewfinder: {
    height: 300,
    borderRadius: 22,
    overflow: 'hidden',
    marginTop: 14,
    backgroundColor: '#04263E',
    borderWidth: 1,
    borderColor: '#0D4A6E',
  },
  noCam: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  noCamText: { color: '#8FB8A8', textAlign: 'center', lineHeight: 22 },
  scanOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderWidth: 2,
    borderColor: '#00E887',
    borderRadius: 18,
    opacity: 0.9,
  },
  scanHint: {
    position: 'absolute',
    bottom: 14,
    color: '#EFFFF6',
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: 'rgba(1,4,10,0.65)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  rexLine: { color: '#DFF7EC', fontSize: 14, lineHeight: 20, marginTop: 12, fontStyle: 'italic' },
  row: { flexDirection: 'row', gap: 10, marginTop: 12 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#04263E',
    borderWidth: 1,
    borderColor: '#0D4A6E',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryText: { color: '#00E887', fontWeight: '700', fontSize: 14 },
  inputRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  input: {
    flex: 1,
    backgroundColor: '#04263E',
    borderWidth: 1,
    borderColor: '#0D4A6E',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#EFFFF6',
    fontSize: 14,
  },
  goBtn: { backgroundColor: '#00E887', borderRadius: 14, paddingHorizontal: 18, justifyContent: 'center' },
  goText: { color: '#01040A', fontWeight: '800', fontSize: 14, letterSpacing: 1 },
  searchInput: {
    backgroundColor: '#04263E',
    borderWidth: 1,
    borderColor: '#0D4A6E',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#EFFFF6',
    fontSize: 14,
    marginTop: 10,
  },
  hit: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#0D4A6E' },
  hitSymbol: { fontWeight: '800', color: '#EFFFF6', fontSize: 15, minWidth: 52 },
  hitName: { flex: 1, color: '#8FB8A8', fontSize: 13 },
  hitMeta: { color: '#DFF7EC', fontSize: 12 },
  error: { color: '#FF4D5E', fontSize: 13, marginTop: 10, lineHeight: 18 },
  recent: { marginTop: 14 },
  recentTitle: { color: '#8FB8A8', fontSize: 11, letterSpacing: 3, fontWeight: '700', marginBottom: 4 },
  attribution: { color: '#5F8577', fontSize: 11, textAlign: 'center', marginTop: 16, marginBottom: 8 },
})
