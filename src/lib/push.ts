// SNIFF — server push alerts (Expo Push via the SNIFF worker).
// Local alerts (src/lib/store.ts + alerts.tsx) keep firing while the app is
// open; this module mirrors them to the worker so the same crossings also
// arrive as server pushes when SNIFF is closed. Everything here is defensive:
// a push token only exists on a physical device, never on an emulator/VM —
// every failure returns null/false and never throws.

import { useEffect } from 'react'
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { getAlerts } from './store'
import { SNIFF_WORKER, sniffToken } from './api'

export const PUSH_LABEL =
  'Push alerts arrive even when SNIFF is closed. Local alerts still fire while the app is open.'

export type PushRuleKind = 'priceAbove' | 'priceBelow' | 'liquidityDropPct' | 'bigSeller'

export interface PushRule {
  id: string
  address: string
  symbol: string
  kind: PushRuleKind
  threshold: number
  baselineLiquidityUsd?: number
  createdAt: string
}

// EAS project id from app.json (extra.eas.projectId). Needed to mint the
// Expo push token on a real device.
function getProjectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined
  return extra?.eas?.projectId
}

// Ask for notification permission (if needed) and mint the Expo push token.
// Returns null on emulator/VM, without permission, offline, or any error.
export async function getExpoPushToken(): Promise<string | null> {
  try {
    const { status } = await Notifications.getPermissionsAsync()
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync()
      if (req.status !== 'granted') return null
    }
    const projectId = getProjectId()
    const token = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)
    return token.data ?? null
  } catch {
    return null
  }
}

// Convert local alerts to server rules. Price maps 1:1 (direction decides
// priceAbove/priceBelow); seller maps to bigSeller with the same sell-volume
// threshold; liquidity is an absolute USD floor locally but a % drop from
// the liquidity at registration time on the server, so it needs one live
// sniff per liquidity alert to compute the drop %. Rules that cannot be
// converted (no live baseline, or the floor is already crossed) are skipped
// — the local alert still covers them while the app is open.
export async function localAlertsToPushRules(): Promise<PushRule[]> {
  const rules: PushRule[] = []
  for (const a of getAlerts()) {
    if (a.triggeredAt) continue
    if (a.kind === 'price') {
      rules.push({
        id: a.id,
        address: a.address,
        symbol: a.symbol,
        kind: a.direction === 'above' ? 'priceAbove' : 'priceBelow',
        threshold: a.threshold,
        createdAt: a.createdAt,
      })
    } else if (a.kind === 'seller') {
      rules.push({
        id: a.id,
        address: a.address,
        symbol: a.symbol,
        kind: 'bigSeller',
        threshold: a.threshold,
        createdAt: a.createdAt,
      })
    } else if (a.kind === 'liquidity') {
      try {
        const r = await sniffToken(a.address)
        const baseline = r.facts.liquidityUsd
        if (baseline == null || baseline <= 0) continue
        const pct = (1 - a.threshold / baseline) * 100
        if (pct <= 0 || pct >= 100) continue
        rules.push({
          id: a.id,
          address: a.address,
          symbol: a.symbol,
          kind: 'liquidityDropPct',
          threshold: Math.round(pct * 10) / 10,
          baselineLiquidityUsd: baseline,
          createdAt: a.createdAt,
        })
      } catch {
        continue
      }
    }
  }
  return rules
}

// Mint the token (if possible) and register the current local alerts with
// the worker. No token -> nothing to register, returns token: null.
// No rules left -> unregisters the token instead of registering an empty set.
export async function syncPushAlerts(): Promise<{ token: string | null; registered: number }> {
  const token = await getExpoPushToken()
  if (!token) return { token: null, registered: 0 }
  const rules = await localAlertsToPushRules()
  try {
    if (rules.length === 0) {
      await unregisterPushToken(token)
      return { token, registered: 0 }
    }
    const res = await fetch(`${SNIFF_WORKER}/api/push/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ expoPushToken: token, rules }),
    })
    if (!res.ok) return { token, registered: 0 }
    const j = (await res.json().catch(() => null)) as { registered?: unknown } | null
    return { token, registered: typeof j?.registered === 'number' ? j.registered : 0 }
  } catch {
    return { token, registered: 0 }
  }
}

export async function unregisterPushToken(token: string): Promise<boolean> {
  try {
    const res = await fetch(`${SNIFF_WORKER}/api/push/unregister`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ expoPushToken: token }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function getPushStatus(token: string): Promise<{ registered: boolean; ruleCount: number } | null> {
  try {
    const res = await fetch(`${SNIFF_WORKER}/api/push/status?token=${encodeURIComponent(token)}`, {
      headers: { accept: 'application/json' },
    })
    if (!res.ok) return null
    const j = (await res.json()) as { registered?: unknown; ruleCount?: unknown }
    return { registered: j.registered === true, ruleCount: typeof j.ruleCount === 'number' ? j.ruleCount : 0 }
  } catch {
    return null
  }
}

// Mounted once in AppProviders: syncs local alerts to the server on app
// start. Silent on emulator/VM (no token) and on any failure.
export function PushAlertsSync() {
  useEffect(() => {
    syncPushAlerts().catch(() => undefined)
  }, [])
  return null
}
