// SNIFF — create a new local wallet (Fix 6).
//
// Generates a 12-word BIP39 backup phrase + Solana keypair IN MEMORY ONLY.
// Nothing is saved until the user confirms they wrote the phrase down and
// taps "Save wallet on this device" — leaving this screen before that
// discards the wallet entirely (no half-custody wallet). The phrase itself
// is NEVER stored: only the base58 secret key goes to Expo SecureStore
// (see src/lib/local-wallet.ts). It is shown ONCE, here, and never again.

import { useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Rex } from '../components/Rex'
import { generateLocalWallet, saveLocalWallet, type GeneratedLocalWallet } from '../lib/local-wallet'

export default function WalletCreateScreen() {
  // Generate exactly once for this screen's lifetime — but keep the REAL
  // error, not a dead end: if generation throws (e.g. no crypto
  // randomness on device), the screen shows what failed and a Try again
  // button that regenerates in place.
  function tryGenerate(): { wallet: GeneratedLocalWallet | null; error: string | null } {
    try {
      return { wallet: generateLocalWallet(), error: null }
    } catch (e) {
      return {
        wallet: null,
        error: e instanceof Error ? e.message : 'Could not generate a wallet on this device.',
      }
    }
  }
  const [generated, setGenerated] = useState(tryGenerate)
  const wallet = generated.wallet
  const createError = generated.error
  const [confirmed, setConfirmed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  function retryGenerate() {
    setConfirmed(false)
    setGenerated(tryGenerate())
  }

  const words = wallet ? wallet.mnemonic.split(' ') : []

  async function handleSave() {
    if (!wallet || !confirmed || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      await saveLocalWallet(wallet)
      // Drop the phrase from memory the moment it is saved: the screen
      // unmounts on replace, taking `generated` (and the phrase) with it.
      router.replace('/wallet')
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save the wallet on this device.')
      setSaving(false)
    }
  }

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>NEW WALLET</Text>
          <Text style={styles.sub}>created on this device, backed up once</Text>
        </View>
        <Rex mood="idle" size={60} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false}>
        {!wallet ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>COULD NOT CREATE WALLET</Text>
            <Text style={styles.cardText}>
              Rex could not generate a wallet on this device.
              {createError ? ` What failed: ${createError}` : ''}
            </Text>
            <Pressable style={styles.primaryBtn} onPress={retryGenerate}>
              <Text style={styles.primaryText}>Try again</Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={() => router.back()}>
              <Text style={styles.secondaryText}>Go back</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>YOUR BACKUP PHRASE — 12 WORDS</Text>
              <Text style={styles.warning}>
                Write these 12 words down on paper, in order, and keep them somewhere safe. Anyone with these words can
                take everything in this wallet. Sniff will NEVER show them again after this screen.
              </Text>
              <View style={styles.wordsGrid}>
                {words.map((word, i) => (
                  <View key={`${i}-${word}`} style={styles.wordCell}>
                    <Text style={styles.wordNum}>{i + 1}</Text>
                    <Text style={styles.word}>{word}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.addressLabel}>WALLET ADDRESS</Text>
              <Text style={styles.address}>
                {wallet.address.slice(0, 8)}…{wallet.address.slice(-8)}
              </Text>
              <Text style={styles.honest}>
                This wallet lives only on this phone. It is separate from any wallet you connect with Mobile Wallet
                Adapter — connecting or disconnecting that wallet never touches this one.
              </Text>
            </View>

            <Pressable
              style={styles.confirmRow}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: confirmed }}
              onPress={() => setConfirmed((c) => !c)}
            >
              <View style={[styles.checkbox, confirmed && styles.checkboxOn]}>
                {confirmed ? <Text style={styles.checkMark}>✓</Text> : null}
              </View>
              <Text style={styles.confirmText}>I wrote down all 12 words, in order, on paper.</Text>
            </Pressable>

            {saveError ? <Text style={styles.error}>{saveError}</Text> : null}

            <Pressable
              style={[styles.primaryBtn, !confirmed && styles.primaryBtnDisabled]}
              onPress={handleSave}
              disabled={!confirmed || saving}
            >
              {saving ? (
                <ActivityIndicator color="#0D1217" />
              ) : (
                <Text style={styles.primaryText}>Save wallet on this device</Text>
              )}
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={() => router.back()} disabled={saving}>
              <Text style={styles.secondaryText}>Cancel — discard this wallet</Text>
            </Pressable>
          </>
        )}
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
  card: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: '#1E2E28',
    borderRadius: 16,
    padding: 16,
    marginTop: 14,
  },
  cardLabel: { color: '#B9CFC2', fontSize: 11, letterSpacing: 2, fontWeight: '800' },
  cardText: { color: '#DCE8DF', fontSize: 13, lineHeight: 19, marginTop: 8 },
  warning: { color: '#FFDD33', fontSize: 13, lineHeight: 19, marginTop: 8, fontWeight: '700' },
  wordsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  wordCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '31%',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: '#1E2E28',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  wordNum: { color: '#7E938A', fontSize: 11, fontWeight: '800' },
  word: { color: '#E9F2EC', fontSize: 14, fontWeight: '700' },
  addressLabel: { color: '#B9CFC2', fontSize: 11, letterSpacing: 2, fontWeight: '800', marginTop: 16 },
  address: { color: '#E9F2EC', fontSize: 16, fontWeight: '800', marginTop: 6 },
  honest: { color: '#B9CFC2', fontSize: 12, lineHeight: 17, marginTop: 10 },
  confirmRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#4BCC00',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: '#4BCC00' },
  checkMark: { color: '#0D1217', fontWeight: '800', fontSize: 14 },
  confirmText: { color: '#E9F2EC', fontSize: 13, lineHeight: 18, flex: 1, fontWeight: '700' },
  error: { color: '#FF3A33', fontSize: 13, lineHeight: 18, marginTop: 12, fontWeight: '700' },
  primaryBtn: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#4BCC00',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  primaryBtnDisabled: { opacity: 0.4 },
  primaryText: { color: '#0D1217', fontWeight: '800', fontSize: 14 },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: '#1E2E28',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 12,
  },
  secondaryText: { color: '#E9F2EC', fontWeight: '700', fontSize: 14 },
})
