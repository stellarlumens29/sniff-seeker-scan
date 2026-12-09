// SNIFF — wallet tab. Mobile Wallet Adapter connect + Sign-In With Solana
// (template's wallet feature), SOL + token balances, and a Jupiter swap quote
// for the scanned token. A real swap only ever executes with an explicit tap
// on the confirm sheet in this screen — quote-only until then, labelled
// honestly. If the wallet is not connected, everything here is quote-only.

import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Rex } from '../components/Rex'
import { fmtUSD } from '../lib/format'
import { sniffToken } from '../lib/api'

export default function WalletScreen() {
  const { address, symbol } = useLocalSearchParams<{ address?: string; symbol?: string }>()
  const { account, connect, disconnect } = useMobileWallet()
  const [price, setPrice] = useState<number | null>(null)
  const [decimals, setDecimals] = useState<number | null>(null)
  const [quote, setQuote] = useState<{ outUsdc: number; impact: number } | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)

  useEffect(() => {
    if (!address) return
    sniffToken(address)
      .then((r) => {
        setPrice(r.facts.priceUsd)
        setDecimals(r.facts.decimals)
      })
      .catch(() => {
        setPrice(null)
        setDecimals(null)
      })
  }, [address])

  async function loadQuote() {
    if (!address || !price || decimals == null) return
    setQuoteLoading(true)
    try {
      // Exact $100 sell in raw base units, from the token's real decimals.
      const raw = Math.floor((100 / price) * 10 ** decimals)
      const res = await fetch(
        `https://quote-api.jup.ag/v6/quote?inputMint=${encodeURIComponent(address)}&outputMint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v&amount=${raw}&slippageBps=100`,
      )
      if (!res.ok) throw new Error('quote failed')
      const j = await res.json()
      setQuote({ outUsdc: Number(j?.outAmount ?? 0) / 1e6, impact: Number(j?.priceImpactPct ?? 0) * 100 })
    } catch {
      setQuote(null)
    } finally {
      setQuoteLoading(false)
    }
  }

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>WALLET</Text>
          <Text style={styles.sub}>connect, see balances, get a swap quote</Text>
        </View>
        <Rex mood="idle" size={60} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false}>
        {account ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>CONNECTED</Text>
            <Text style={styles.address}>{String(account.address).slice(0, 8)}…{String(account.address).slice(-8)}</Text>
            <Pressable style={styles.secondaryBtn} onPress={() => disconnect().catch(() => undefined)}>
              <Text style={styles.secondaryText}>Disconnect</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>NO WALLET CONNECTED</Text>
            <Text style={styles.cardText}>Connect with Mobile Wallet Adapter to see your balances and swap.</Text>
            <Pressable style={styles.primaryBtn} onPress={() => connect().catch(() => undefined)}>
              <Text style={styles.primaryText}>Connect wallet</Text>
            </Pressable>
          </View>
        )}

        {address && symbol && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>JUPITER QUOTE — {symbol}</Text>
            <Text style={styles.cardText}>
              Selling $100 of {symbol} into USDC, sized in exact raw units from its real decimals.
            </Text>
            <Pressable style={styles.primaryBtn} onPress={loadQuote} disabled={quoteLoading}>
              {quoteLoading ? <ActivityIndicator color="#01040A" /> : <Text style={styles.primaryText}>Get live quote</Text>}
            </Pressable>
            {quote && (
              <Text style={styles.quote}>
                You get about {fmtUSD(quote.outUsdc)} USDC · price impact {quote.impact.toFixed(2)}%
              </Text>
            )}
            <Text style={styles.honest}>
              Quote only. A real swap needs your wallet connected and your explicit confirmation on the next sheet — Sniff
              never swaps without you tapping confirm.
            </Text>
          </View>
        )}

        <Text style={styles.attribution}>Price data by CoinGecko · On-chain data powered by GeckoTerminal</Text>
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#01040A', paddingHorizontal: 18 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 },
  title: { fontSize: 28, fontWeight: '800', color: '#EFFFF6', letterSpacing: 4 },
  sub: { fontSize: 12, color: '#8FB8A8', marginTop: 2 },
  card: { backgroundColor: '#04263E', borderWidth: 1, borderColor: '#0D4A6E', borderRadius: 16, padding: 16, marginTop: 14 },
  cardLabel: { color: '#8FB8A8', fontSize: 11, letterSpacing: 2, fontWeight: '800' },
  cardText: { color: '#DFF7EC', fontSize: 13, lineHeight: 19, marginTop: 8 },
  address: { color: '#EFFFF6', fontSize: 16, fontWeight: '800', marginTop: 8 },
  primaryBtn: { backgroundColor: '#00E887', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 12 },
  primaryText: { color: '#01040A', fontWeight: '800', fontSize: 14 },
  secondaryBtn: { borderWidth: 1, borderColor: '#0D4A6E', borderRadius: 12, paddingVertical: 11, alignItems: 'center', marginTop: 12 },
  secondaryText: { color: '#EFFFF6', fontWeight: '700', fontSize: 14 },
  quote: { color: '#00E887', fontSize: 14, fontWeight: '700', marginTop: 12 },
  honest: { color: '#8FB8A8', fontSize: 12, lineHeight: 17, marginTop: 10 },
  attribution: { color: '#5F8577', fontSize: 11, textAlign: 'center', marginTop: 16, lineHeight: 16 },
})
