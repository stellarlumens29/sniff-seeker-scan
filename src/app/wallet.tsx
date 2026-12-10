// SNIFF — wallet tab. Mobile Wallet Adapter connect + Sign-In With Solana
// (template's wallet feature), SOL + token balances, and a Jupiter swap quote
// for the scanned token. A real swap only ever executes with an explicit tap
// on the confirm sheet in this screen — quote-only until then, labelled
// honestly. If the wallet is not connected, everything here is quote-only.
//
// Fix 3: the Solana cluster switch (ClusterUiSelect) lives here, plus a
// "Cluster settings" row to /settings/cluster — previously unreachable.
// Fix 4: a failed MWA connect now shows the real error + what to do, instead
// of swallowing it silently (connect().catch(() => undefined)).
// Fix 6: an in-app local wallet can be created (see wallet-create.tsx); its
// secret lives only in Expo SecureStore. It is shown separately, labelled
// LOCAL WALLET, and never replaces or interferes with MWA connect/disconnect.

import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Rex } from '../components/Rex'
import { SniffIcon } from '../components/SniffIcon'
import { ClusterUiSelect } from '../features/cluster/ui/cluster-ui-select'
import { fmtUSD } from '../lib/format'
import { sniffToken, walletHoldings, type WalletHoldings } from '../lib/api'
import { deleteLocalWallet, loadLocalWallet, type StoredLocalWallet } from '../lib/local-wallet'
import Attribution from '../components/Attribution'

const NO_WALLET_APP_MESSAGE =
  'No wallet app found — install Phantom or Solflare from the Play Store, or Fake Wallet for testing.'

/**
 * Turn a Mobile Wallet Adapter connect() failure into a readable message.
 * Verified against the kit's source: when no MWA wallet app is installed,
 * the protocol layer throws SolanaMobileWalletAdapterProtocolError with code
 * ERROR_WALLET_NOT_FOUND (see @solana-mobile/mobile-wallet-adapter-protocol
 * error codes). A declined/cancelled authorization surfaces separately.
 * Anything else falls back to the error's own message — never swallowed.
 */
function connectErrorMessage(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code
  const message = error instanceof Error ? error.message : String(error ?? '')
  if (code === 'ERROR_WALLET_NOT_FOUND' || /WALLET_NOT_FOUND/i.test(message)) {
    return NO_WALLET_APP_MESSAGE
  }
  if (/cancel|declined|rejected|AUTHORIZATION_FAILED/i.test(message)) {
    return 'Connection was cancelled or declined in the wallet app. Tap Connect wallet to try again.'
  }
  return message ? `Connect failed: ${message}` : 'Connect failed for an unknown reason. Try again.'
}

export default function WalletScreen() {
  const { address, symbol } = useLocalSearchParams<{ address?: string; symbol?: string }>()
  const { account, connect, disconnect } = useMobileWallet()
  const [price, setPrice] = useState<number | null>(null)
  const [decimals, setDecimals] = useState<number | null>(null)
  const [quote, setQuote] = useState<{ outUsdc: number; impact: number } | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [holdings, setHoldings] = useState<WalletHoldings | null>(null)
  const [holdingsLoading, setHoldingsLoading] = useState(false)
  const [holdingsError, setHoldingsError] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [localWallet, setLocalWallet] = useState<StoredLocalWallet | null>(null)
  const [localHoldings, setLocalHoldings] = useState<WalletHoldings | null>(null)
  const [localHoldingsLoading, setLocalHoldingsLoading] = useState(false)
  const [localHoldingsError, setLocalHoldingsError] = useState(false)

  const loadLocal = useCallback(() => {
    loadLocalWallet()
      .then((w) => setLocalWallet(w))
      .catch(() => setLocalWallet(null))
  }, [])
  // Re-read the local wallet every time the screen is focused, so a wallet
  // created (or deleted) elsewhere shows up on return.
  useFocusEffect(loadLocal)

  async function handleConnect() {
    if (connecting) return
    setConnecting(true)
    setConnectError(null)
    try {
      await connect()
      // Success: connectError stays cleared; the CONNECTED card renders.
    } catch (error) {
      // A failed connect must leave the screen showing NO WALLET CONNECTED
      // plus this error — never a faked connected state.
      setConnectError(connectErrorMessage(error))
    } finally {
      setConnecting(false)
    }
  }

  function handleDeleteLocalWallet() {
    if (!localWallet) return
    Alert.alert(
      'Delete local wallet?',
      'This removes the wallet from this device. You can only get it back with the 12-word backup phrase you wrote down when you created it. There is no other recovery.',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteLocalWallet()
              .then(() => {
                setLocalWallet(null)
                setLocalHoldings(null)
                setLocalHoldingsError(false)
              })
              .catch(() => {
                Alert.alert('Could not delete', 'The local wallet could not be removed. Try again.')
              })
          },
        },
      ],
    )
  }

  // Live holdings + PnL for the connected wallet (CoinGecko wallet
  // endpoints via the SNIFF worker). Only when a wallet is connected.
  useEffect(() => {
    if (!account) {
      setHoldings(null)
      setHoldingsError(false)
      return
    }
    const addr = String(account.address)
    setHoldingsLoading(true)
    setHoldingsError(false)
    walletHoldings(addr)
      .then((w) => setHoldings(w))
      .catch(() => setHoldingsError(true))
      .finally(() => setHoldingsLoading(false))
  }, [account])

  // Same live holdings for the local (in-app created) wallet, if one exists.
  useEffect(() => {
    if (!localWallet) {
      setLocalHoldings(null)
      setLocalHoldingsError(false)
      return
    }
    setLocalHoldingsLoading(true)
    setLocalHoldingsError(false)
    walletHoldings(localWallet.address)
      .then((w) => setLocalHoldings(w))
      .catch(() => setLocalHoldingsError(true))
      .finally(() => setLocalHoldingsLoading(false))
  }, [localWallet])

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
            <Text style={styles.address}>
              {String(account.address).slice(0, 8)}…{String(account.address).slice(-8)}
            </Text>
            <Pressable style={styles.secondaryBtn} onPress={() => disconnect().catch(() => undefined)}>
              <Text style={styles.secondaryText}>Disconnect</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>NO WALLET CONNECTED</Text>
            <Text style={styles.cardText}>Connect with Mobile Wallet Adapter to see your balances and swap.</Text>
            <Pressable style={styles.primaryBtn} onPress={handleConnect} disabled={connecting}>
              {connecting ? (
                <ActivityIndicator color="#0D1217" />
              ) : (
                <>
                  <SniffIcon name="wallet" size={18} color="#0D1217" />
                  <Text style={styles.primaryText}>Connect wallet</Text>
                </>
              )}
            </Pressable>
            {connectError ? <Text style={styles.error}>{connectError}</Text> : null}
          </View>
        )}

        {/* Fix 6 — local wallet (in-app created, SecureStore only). */}
        {localWallet ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>LOCAL WALLET — ON THIS DEVICE</Text>
            <Text style={styles.address}>
              {localWallet.address.slice(0, 8)}…{localWallet.address.slice(-8)}
            </Text>
            <Text style={styles.cardText}>
              Created in Sniff, backed up once with your 12-word phrase. This is not your connected Mobile Wallet
              Adapter wallet.
            </Text>
            {localHoldingsLoading ? (
              <ActivityIndicator color="#4BCC00" style={{ marginTop: 12 }} />
            ) : localHoldingsError ? (
              <Text style={styles.honest}>
                Holdings could not load right now. Your local wallet is still on this device.
              </Text>
            ) : localHoldings ? (
              <>
                <Text style={styles.total}>
                  {localHoldings.totalUsd != null ? fmtUSD(localHoldings.totalUsd) : 'n/a'}
                </Text>
                <Text style={styles.cardText}>
                  {localHoldings.totalHoldings} holding{localHoldings.totalHoldings === 1 ? '' : 's'} on Solana
                  {localHoldings.pnl?.totalUsd != null
                    ? ` · PnL ${localHoldings.pnl.totalUsd >= 0 ? '+' : ''}${fmtUSD(localHoldings.pnl.totalUsd)}`
                    : ''}
                </Text>
                {localHoldings.holdings.length === 0 ? (
                  <Text style={styles.honest}>No priced holdings found on Solana for this wallet.</Text>
                ) : (
                  localHoldings.holdings.map((h) => (
                    <View key={h.address ?? h.symbol} style={styles.holdingRow}>
                      <View style={styles.holdingMain}>
                        <Text style={styles.holdingSymbol}>{h.symbol || '???'}</Text>
                        <Text style={styles.holdingMeta}>
                          {h.balance != null ? h.balance.toLocaleString('en-US', { maximumFractionDigits: 4 }) : 'n/a'}
                          {h.change24h != null
                            ? ` · ${h.change24h >= 0 ? '+' : ''}${h.change24h.toFixed(1)}% / 24h`
                            : ''}
                        </Text>
                      </View>
                      <Text style={styles.holdingValue}>{h.valueUsd != null ? fmtUSD(h.valueUsd) : 'n/a'}</Text>
                    </View>
                  ))
                )}
              </>
            ) : null}
            <Pressable style={styles.dangerBtn} onPress={handleDeleteLocalWallet}>
              <Text style={styles.dangerText}>Delete local wallet</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>NO LOCAL WALLET</Text>
            <Text style={styles.cardText}>
              No wallet app on this phone? Create one inside Sniff instead. You get a 12-word backup phrase to write
              down — the wallet lives only on this device.
            </Text>
            <Pressable style={styles.secondaryBtn} onPress={() => router.push('/wallet-create')}>
              <Text style={styles.secondaryText}>Create new wallet</Text>
            </Pressable>
          </View>
        )}

        {/* Fix 3 — cluster switch, reachable from the Wallet screen. */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>NETWORK — SOLANA CLUSTER</Text>
          <View style={{ marginTop: 12 }}>
            <ClusterUiSelect />
          </View>
          <Text style={styles.honest}>
            Switching cluster changes the RPC your wallet authorizes against. A fresh install starts on Mainnet.
          </Text>
          <Pressable style={styles.secondaryBtn} onPress={() => router.push('/settings/cluster')}>
            <Text style={styles.secondaryText}>Cluster settings</Text>
          </Pressable>
        </View>

        {account && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>HOLDINGS — LIVE FROM COINGECKO</Text>
            {holdingsLoading ? (
              <ActivityIndicator color="#4BCC00" style={{ marginTop: 12 }} />
            ) : holdingsError ? (
              <Text style={styles.honest}>Holdings could not load right now. Your wallet is still connected.</Text>
            ) : holdings ? (
              <>
                <Text style={styles.total}>{holdings.totalUsd != null ? fmtUSD(holdings.totalUsd) : 'n/a'}</Text>
                <Text style={styles.cardText}>
                  {holdings.totalHoldings} holding{holdings.totalHoldings === 1 ? '' : 's'} on Solana
                  {holdings.pnl?.totalUsd != null
                    ? ` · PnL ${holdings.pnl.totalUsd >= 0 ? '+' : ''}${fmtUSD(holdings.pnl.totalUsd)}`
                    : ''}
                </Text>
                {holdings.holdings.length === 0 ? (
                  <Text style={styles.honest}>No priced holdings found on Solana for this wallet.</Text>
                ) : (
                  holdings.holdings.map((h) => (
                    <View key={h.address ?? h.symbol} style={styles.holdingRow}>
                      <View style={styles.holdingMain}>
                        <Text style={styles.holdingSymbol}>{h.symbol || '???'}</Text>
                        <Text style={styles.holdingMeta}>
                          {h.balance != null ? h.balance.toLocaleString('en-US', { maximumFractionDigits: 4 }) : 'n/a'}
                          {h.change24h != null
                            ? ` · ${h.change24h >= 0 ? '+' : ''}${h.change24h.toFixed(1)}% / 24h`
                            : ''}
                        </Text>
                      </View>
                      <Text style={styles.holdingValue}>{h.valueUsd != null ? fmtUSD(h.valueUsd) : 'n/a'}</Text>
                    </View>
                  ))
                )}
              </>
            ) : null}
          </View>
        )}

        {address && symbol && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>JUPITER QUOTE — {symbol}</Text>
            <Text style={styles.cardText}>
              Selling $100 of {symbol} into USDC, sized in exact raw units from its real decimals.
            </Text>
            <Pressable style={styles.primaryBtn} onPress={loadQuote} disabled={quoteLoading}>
              {quoteLoading ? (
                <ActivityIndicator color="#0D1217" />
              ) : (
                <Text style={styles.primaryText}>Get live quote</Text>
              )}
            </Pressable>
            {quote && (
              <Text style={styles.quote}>
                You get about {fmtUSD(quote.outUsdc)} USDC · price impact {quote.impact.toFixed(2)}%
              </Text>
            )}
            <Text style={styles.honest}>
              Quote only. A real swap needs your wallet connected and your explicit confirmation on the next sheet —
              Sniff never swaps without you tapping confirm.
            </Text>
          </View>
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
  address: { color: '#E9F2EC', fontSize: 16, fontWeight: '800', marginTop: 8 },
  primaryBtn: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#4BCC00',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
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
  dangerBtn: {
    borderWidth: 1,
    borderColor: '#FF3A33',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 12,
  },
  dangerText: { color: '#FF3A33', fontWeight: '700', fontSize: 14 },
  quote: { color: '#00A83E', fontSize: 14, fontWeight: '700', marginTop: 12 },
  honest: { color: '#B9CFC2', fontSize: 12, lineHeight: 17, marginTop: 10 },
  error: { color: '#FF3A33', fontSize: 13, lineHeight: 18, marginTop: 12, fontWeight: '700' },
  total: { color: '#E9F2EC', fontSize: 26, fontWeight: '800', marginTop: 8 },
  holdingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#1E2E28',
    paddingVertical: 10,
    marginTop: 10,
  },
  holdingMain: { flex: 1 },
  holdingSymbol: { color: '#E9F2EC', fontSize: 14, fontWeight: '800' },
  holdingMeta: { color: '#B9CFC2', fontSize: 12, marginTop: 2 },
  holdingValue: { color: '#E9F2EC', fontSize: 14, fontWeight: '700' },
  attribution: { color: '#7E938A', fontSize: 11, textAlign: 'center', marginTop: 16, lineHeight: 16 },
})
