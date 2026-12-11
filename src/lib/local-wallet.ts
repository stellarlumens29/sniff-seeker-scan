// SNIFF — local (in-app created) wallet.
//
// A wallet created inside SNIFF, NOT an MWA connection. The secret key lives
// ONLY in Expo SecureStore (hardware-backed keychain/keystore on device).
// It is NEVER written to AsyncStorage, MMKV, or any plaintext file, and the
// 12-word backup phrase is shown ONCE on the create screen and never stored
// anywhere — lose the phrase and the wallet cannot be recovered.
//
// Crypto stack (all pure JS, no WebCrypto/subtle dependency at runtime, so
// it works on React Native/Hermes):
//   - @scure/bip39 (audited) — 12-word BIP39 mnemonic, 128-bit entropy.
//     Randomness comes from crypto.getRandomValues, installed by
//     react-native-quick-crypto's install(), called at the very top of
//     src/app/_layout.tsx. A bare `import 'react-native-quick-crypto'`
//     does NOT install the globals (its README requires the explicit
//     install() call) — v3.1 shipped the package installed but never
//     imported, so generateMnemonic threw on device.
//   - ed25519-hd-key (audited) — Solana derivation path m/44'/501'/0'/0'.
//   - tweetnacl (audited) — ed25519 keypair from the derived 32-byte seed.
//   - @solana/kit base58 codec — address / secret-key base58 encoding.
// Cross-checked in Node: for the standard BIP39 test mnemonic the address
// derived here matches @solana/kit's createKeyPairSignerFromPrivateKeyBytes
// exactly, and nacl signatures verify.
//
// What this module does NOT do: it does not wire the local keypair into the
// template's SIWS / message-signing flows. Those flows are MWA-only —
// executeWalletSignIn() takes the MWA `signIn` function and
// executeWalletSignMessage() takes the MWA `signMessages` function, and
// there is no supported way to substitute a local signer without surgery on
// the shared wallet/tools features. signWithLocalWallet() below is a pure,
// tested signing primitive for a future wiring task; no screen calls it yet.

import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/english.js'
import { derivePath } from 'ed25519-hd-key'
import * as SecureStore from 'expo-secure-store'
import { getBase58Decoder, getBase58Encoder } from '@solana/kit'
import nacl from 'tweetnacl'

/** SecureStore key for the single local wallet. Bump the suffix to rotate. */
export const LOCAL_WALLET_STORAGE_KEY = 'sniff.local-wallet.v1'

/** Standard Solana BIP44 derivation path (account 0, change 0). */
export const LOCAL_WALLET_DERIVATION_PATH = "m/44'/501'/0'/0'"

export interface GeneratedLocalWallet {
  /** 12-word BIP39 mnemonic — show once, never store. */
  mnemonic: string
  /** Base58 Solana address (public key). */
  address: string
  /** Base58 64-byte secret key (Phantom-style backup) — store in SecureStore only. */
  secretKeyBase58: string
}

export interface StoredLocalWallet {
  address: string
  secretKeyBase58: string
}

function bytesToHex(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0')
  }
  return out
}

function secretKeyToAddress(secretKeyBase58: string): string | null {
  try {
    const secretKey = getBase58Encoder().encode(secretKeyBase58)
    if (secretKey.length !== nacl.sign.secretKeyLength) return null
    const pair = nacl.sign.keyPair.fromSecretKey(new Uint8Array(secretKey))
    return getBase58Decoder().decode(pair.publicKey)
  } catch {
    return null
  }
}

/**
 * Derive a Solana wallet from a BIP39 mnemonic. Pure function — safe to
 * unit-test in Node. Throws on an invalid mnemonic.
 */
export function walletFromMnemonic(mnemonic: string): GeneratedLocalWallet {
  const phrase = mnemonic.trim().split(/\s+/).join(' ')
  if (!validateMnemonic(phrase, wordlist)) {
    throw new Error('Invalid backup phrase.')
  }
  const seed = mnemonicToSeedSync(phrase)
  const derived = derivePath(LOCAL_WALLET_DERIVATION_PATH, bytesToHex(seed))
  const pair = nacl.sign.keyPair.fromSeed(new Uint8Array(derived.key))
  return {
    mnemonic: phrase,
    address: getBase58Decoder().decode(pair.publicKey),
    secretKeyBase58: getBase58Decoder().decode(pair.secretKey),
  }
}

/** Generate a brand-new local wallet (fresh 12-word phrase). Pure. */
export function generateLocalWallet(): GeneratedLocalWallet {
  return walletFromMnemonic(generateMnemonic(wordlist))
}

/**
 * Persist a generated wallet. ONLY the base58 secret key + address are
 * stored, in SecureStore — the mnemonic is never stored anywhere.
 */
export async function saveLocalWallet(wallet: GeneratedLocalWallet): Promise<void> {
  const stored: StoredLocalWallet = { address: wallet.address, secretKeyBase58: wallet.secretKeyBase58 }
  await SecureStore.setItemAsync(LOCAL_WALLET_STORAGE_KEY, JSON.stringify(stored), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED,
  })
}

/**
 * Load the stored local wallet, or null when none exists. The stored secret
 * is integrity-checked: the address re-derived from the secret must match
 * the stored address, otherwise the record is treated as corrupt/absent.
 */
export async function loadLocalWallet(): Promise<StoredLocalWallet | null> {
  const raw = await SecureStore.getItemAsync(LOCAL_WALLET_STORAGE_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<StoredLocalWallet>
    if (typeof parsed.address !== 'string' || typeof parsed.secretKeyBase58 !== 'string') return null
    if (secretKeyToAddress(parsed.secretKeyBase58) !== parsed.address) return null
    return { address: parsed.address, secretKeyBase58: parsed.secretKeyBase58 }
  } catch {
    return null
  }
}

/** Delete the stored local wallet. The backup phrase is the only recovery. */
export async function deleteLocalWallet(): Promise<void> {
  await SecureStore.deleteItemAsync(LOCAL_WALLET_STORAGE_KEY)
}

/**
 * Sign raw message bytes with the stored local wallet and return the
 * 64-byte ed25519 signature. Pure signing primitive for a future wiring
 * task — NO screen or sign flow calls this yet (the template SIWS /
 * message-signing flows are MWA-only; see the header comment).
 */
export async function signWithLocalWallet(message: Uint8Array): Promise<Uint8Array> {
  const stored = await loadLocalWallet()
  if (!stored) {
    throw new Error('No local wallet on this device.')
  }
  const secretKey = getBase58Encoder().encode(stored.secretKeyBase58)
  const pair = nacl.sign.keyPair.fromSecretKey(new Uint8Array(secretKey))
  return nacl.sign.detached(message, pair.secretKey)
}
