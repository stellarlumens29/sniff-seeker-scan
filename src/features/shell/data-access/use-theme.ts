// SNIFF design tokens v2 — CoinGecko Brand Kit official colors.
// Moon Night base (never pure black), Gecko Green #4BCC00 on contained
// primary buttons / tiny nodes only, Bright Green #A6EF5F for small
// labels/dots/rings only, soft sage text scale. Eye-safety is a hard
// founder rule: no harsh neon on pure black, comfortable contrast.

import * as SystemUI from 'expo-system-ui'
import { useEffect } from 'react'
import { Uniwind, useUniwind } from 'uniwind'

export type Theme = 'dark' | 'light' | 'system'
export type ThemeOption = { label: string; name: Theme }

export const SniffColorsV2 = {
  // --- official CoinGecko core ---
  geckoGreen: '#4BCC00', // primary buttons only
  moonNight: '#0D1217', // base dark color for backgrounds (never pure #000000)
  moonLight: '#FFFFFF', // display text

  // --- official secondary ---
  brightGreen: '#A6EF5F', // accents, labels, dots, rings — max 85% opacity
  forestGreen: '#19412D', // glows, depth, bold full-bleed backgrounds

  // --- official semantic (Moon Design System UI states ONLY) ---
  success: '#00A83E',
  danger: '#FF3A33',
  warning: '#FFDD33',
  info: '#33C0FF',

  // --- GeckoTerminal accent (GT brand purple, attribution dot only) ---
  gtPurple: '#A829B7',

  // --- app surfaces (built from the official base, never flat black) ---
  bg: '#0D1217',
  bgDeep: '#0B110E', // bottom of the vertical abyss gradient
  bgTop: '#0E1512', // top of the vertical abyss gradient
  surface: 'rgba(255,255,255,0.04)', // card fill over Moon Night
  surfaceRaised: 'rgba(255,255,255,0.06)',
  border: '#1E2E28', // soft card border (Forest-tinted, not grey)
  borderActive: 'rgba(166,239,95,0.25)', // active card / avatar ring
  glowForest: 'rgba(25,65,45,0.55)', // ambient top glow
  glowForestSoft: 'rgba(25,65,45,0.35)', // ambient bottom glow
  gridLine: 'rgba(166,239,95,0.045)', // 1px background grid
  grainOpacity: 0.05,

  // --- text (Inter, official logotype font) ---
  text: '#E9F2EC', // primary — soft white, never pure white
  textBody: '#DCE8DF', // body copy
  textSecondary: '#B9CFC2', // secondary sage
  textMuted: '#8CA396', // micro labels, meta
  textFaint: '#7E938A', // inactive tab icons/labels, placeholders
  textOnGreen: '#0D1217', // text on a #4BCC00 button

  // --- tab bar ---
  tabBarBg: 'rgba(13,18,23,0.92)',
  tabActive: '#4BCC00',
  tabInactive: '#7E938A',
} as const

const ACTIVE_TINT = SniffColorsV2.geckoGreen
const BG_DARK = SniffColorsV2.bg
const BG_LIGHT = '#FFFFFF'
const FG_DARK = SniffColorsV2.text
const FG_LIGHT = '#111827'
const MUTED_DARK = SniffColorsV2.textMuted
const MUTED_LIGHT = '#6B7280'

const themes: ThemeOption[] = [
  { label: 'Dark', name: 'dark' },
  { label: 'Light', name: 'light' },
  { label: 'System', name: 'system' },
]

export interface UseThemeResult {
  activeTheme: Theme
  backgroundColor: string
  foregroundColor: string
  iconColor: { default: string; selected: string }
  indicatorColor: string
  isDark: boolean
  isLight: boolean
  mutedColor: string
  navigationHeaderOptions: {
    headerShadowVisible: false
    headerStyle: { backgroundColor: string }
    headerTitleAlign: 'left'
    headerTintColor: string
    headerTitleStyle: { color: string }
  }
  theme: 'dark' | 'light'
  themes: ThemeOption[]
  tintColor: string
}

export function setTheme(theme: Theme) {
  Uniwind.setTheme(theme)
}

export function useTheme(): UseThemeResult {
  const { hasAdaptiveThemes, theme } = useUniwind()
  const isDark = theme === 'dark'
  const isLight = theme === 'light'
  const backgroundColor = isLight ? BG_LIGHT : BG_DARK
  const foregroundColor = isLight ? FG_LIGHT : FG_DARK
  const mutedColor = isLight ? MUTED_LIGHT : MUTED_DARK

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(backgroundColor).catch(() => undefined)
  }, [backgroundColor])

  return {
    activeTheme: hasAdaptiveThemes ? 'system' : theme,
    backgroundColor,
    foregroundColor,
    iconColor: { default: mutedColor, selected: ACTIVE_TINT },
    indicatorColor: isLight ? '#E6F4FE' : SniffColorsV2.border,
    isDark,
    isLight,
    mutedColor,
    navigationHeaderOptions: {
      headerShadowVisible: false,
      headerStyle: { backgroundColor },
      headerTitleAlign: 'left',
      headerTintColor: ACTIVE_TINT,
      headerTitleStyle: { color: foregroundColor },
    },
    theme,
    themes,
    tintColor: ACTIVE_TINT,
  }
}
