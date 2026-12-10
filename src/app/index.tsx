// SNIFF — home / scan screen. The heart of the app.
// Camera viewfinder with sonar pulse rings, Rex on the hunt, and three ways
// in: live QR scan, scan from gallery / screenshot, paste an address, or
// search by name or symbol. No dog anywhere: Rex the gecko does the sniffing.

import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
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
import { SniffIcon } from '../components/SniffIcon'
import { SonarRings } from '../components/SonarRing'
import { isSolanaAddress, searchTokens, type SearchHit } from '../lib/api'
import { clearScanDraft, getHistory, getScanDraft, saveScanDraft } from '../lib/store'
import { fmtUSD } from '../lib/format'
import Attribution from '../components/Attribution'

function extractAddress(text: string): string | null {
  const m = text.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/)
  return m && isSolanaAddress(m[0]) ? m[0] : null
}

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions()
  const [scanning, setScanning] = useState(true)
  const [busy, setBusy] = useState(false)
  // Scan drafts live in MMKV, not just useState: this tab remounts when
  // the user navigates away and back, which would wipe typed text.
  const [pasted, setPasted] = useState(() => getScanDraft().pasted)
  const [query, setQuery] = useState(() => getScanDraft().query)
  const [hits, setHits] = useState<SearchHit[]>([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recent, setRecent] = useState(getHistory().slice(0, 3))
  const scannedRef = useRef(false)
  const askedPermissionRef = useRef(false)
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Persist drafts on every keystroke; restored by the useState
  // initializers above on (re)mount.
  useEffect(() => {
    saveScanDraft({ pasted, query })
  }, [pasted, query])

  // Ask once on mount. Without the guard, a denial re-triggers the effect
  // (permission object changes) and re-prompts in a loop.
  useEffect(() => {
    if (permission?.granted || askedPermissionRef.current) return
    askedPermissionRef.current = true
    requestPermission()
  }, [permission, requestPermission])

  const go = useCallback((address: string) => {
    if (scannedRef.current) return
    scannedRef.current = true
    setScanning(false)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
    // Successful sniff navigation: the draft has served its purpose.
    clearScanDraft()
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
            {permission?.canAskAgain === false ? (
              <>
                <Text style={styles.noCamText}>
                  Camera access is turned off for SNIFF and can no longer be asked in-app. Enable it in Android
                  Settings → Apps → SNIFF → Permissions → Camera.
                </Text>
                <Pressable style={styles.camBtn} onPress={() => Linking.openSettings()}>
                  <Text style={styles.camBtnText}>Open app settings</Text>
                </Pressable>
              </>
            ) : (
              <Pressable style={styles.camBtn} onPress={() => requestPermission()}>
                <Text style={styles.camBtnText}>Allow camera</Text>
              </Pressable>
            )}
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
          {busy ? <ActivityIndicator color="#4BCC00" /> : <SniffIcon name="gallery" size={18} color="#A6EF5F" />}
          {busy ? null : <Text style={styles.secondaryText}>Scan from gallery</Text>}
        </Pressable>
        <Pressable style={styles.secondaryBtn} onPress={() => router.push('/trending')}>
          <SniffIcon name="trending" size={18} color="#A6EF5F" />
          <Text style={styles.secondaryText}>Trending</Text>
        </Pressable>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Paste a token address"
          placeholderTextColor="#7E938A"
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
        placeholderTextColor="#7E938A"
        value={query}
        onChangeText={onQueryChange}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {searching && <ActivityIndicator color="#4BCC00" style={{ marginTop: 8 }} />}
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
              <Text style={[styles.hitMeta, { color: h.verdict === 'SAFE' ? '#00A83E' : h.verdict === 'CAUTION' ? '#FFDD33' : '#FF3A33' }]}>
                {h.score} · {h.verdict}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <Attribution />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0D1217', paddingHorizontal: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 },
  brand: { fontSize: 34, fontWeight: '800', color: '#E9F2EC', letterSpacing: 8 },
  tagline: { fontSize: 12, color: '#B9CFC2', letterSpacing: 2, marginTop: 2 },
  viewfinder: {
    height: 300,
    borderRadius: 22,
    overflow: 'hidden',
    marginTop: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: '#1E2E28',
  },
  noCam: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  noCamText: { color: '#B9CFC2', textAlign: 'center', lineHeight: 22 },
  camBtn: { backgroundColor: '#4BCC00', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 22, marginTop: 4 },
  camBtnText: { color: '#0D1217', fontWeight: '800', fontSize: 14 },
  scanOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderWidth: 2,
    borderColor: '#A6EF5F',
    borderRadius: 18,
    opacity: 0.9,
  },
  scanHint: {
    position: 'absolute',
    bottom: 14,
    color: '#E9F2EC',
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: 'rgba(13,18,23,0.65)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  rexLine: { color: '#DCE8DF', fontSize: 14, lineHeight: 20, marginTop: 12, fontStyle: 'italic' },
  row: { flexDirection: 'row', gap: 10, marginTop: 12 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: '#1E2E28',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: '#A6EF5F', fontWeight: '700', fontSize: 14 },
  inputRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  input: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: '#1E2E28',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#E9F2EC',
    fontSize: 14,
  },
  goBtn: { backgroundColor: '#4BCC00', borderRadius: 14, paddingHorizontal: 20, justifyContent: 'center' },
  goText: { color: '#0D1217', fontWeight: '800', fontSize: 14, letterSpacing: 1 },
  searchInput: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: '#1E2E28',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#E9F2EC',
    fontSize: 14,
    marginTop: 10,
  },
  hit: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#1E2E28' },
  hitSymbol: { fontWeight: '800', color: '#E9F2EC', fontSize: 15, minWidth: 52 },
  hitName: { flex: 1, color: '#B9CFC2', fontSize: 13 },
  hitMeta: { color: '#DCE8DF', fontSize: 12 },
  error: { color: '#FF3A33', fontSize: 13, marginTop: 10, lineHeight: 18 },
  recent: { marginTop: 14 },
  recentTitle: { color: '#B9CFC2', fontSize: 11, letterSpacing: 3, fontWeight: '700', marginBottom: 4 },
  attribution: { color: '#7E938A', fontSize: 11, textAlign: 'center', marginTop: 16, marginBottom: 8 },
})
