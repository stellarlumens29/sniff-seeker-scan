// Attribution — official data-source attributions for SNIFF.
//
// Per the CoinGecko attribution guide (brand.coingecko.com/resources/attribution-guide):
//   - Market/price data  -> CoinGecko logo + "Data powered by" / "Price data provided by"
//   - On-chain data      -> GeckoTerminal logo + "On-chain data powered by"
// Logos are used unmodified, never obscured, with links to the data sources.
// No endorsement or partnership is implied.
//
// Logo sources (official, unmodified):
//   - CoinGecko symbol: official CG-Symbol.svg from the CoinGecko Brand Kit.
//     Canonical file: assets/images/coingecko-symbol.svg
//   - GeckoTerminal symbol: served from GeckoTerminal's own CDN
//     (https://s.geckoterminal.com/_next/static/media/logo_symbol.4c86b28d.svg),
//     referenced by geckoterminal.com's own homepage.
//     Canonical file: assets/images/geckoterminal-logo.svg
//
// NOTE: this project has no SVG Metro transformer configured, so the logos are
// rendered with SvgXml from react-native-svg. The XML strings below are
// VERBATIM copies of the canonical files above — if a logo file is ever
// replaced, copy its new contents here too. Do not edit the artwork.

import { Linking, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { SvgXml } from 'react-native-svg'

export interface AttributionProps {
  /** Smaller logos (14px) and 10px text; default is 18px logos and 12px text. */
  compact?: boolean
  /** Show the CoinGecko row (price/market data). Default true. */
  showCoinGecko?: boolean
  /** Show the GeckoTerminal row (on-chain data). Default true. */
  showGeckoTerminal?: boolean
  /** Text colour for the attribution labels. Defaults to the app muted text. */
  textColor?: string
  /** Extra container styling. */
  style?: StyleProp<ViewStyle>
}

// Verbatim copy of assets/images/coingecko-symbol.svg (official CG-Symbol.svg).
// Paths are the official artwork, UNMODIFIED. The viewBox "-8 -8 80 80" is
// brand clearspace padding (12.5% each side) around the coin — the artwork
// itself is NOT redrawn; the padding is what makes the gecko read as a small
// gecko inside the yellow coin with yellow margins (v3.1 11 Des 2026).
const COINGECKO_SYMBOL_XML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 80 80"><g transform="translate(.26)scale(.06349)"><path fill="#FFE866" d="M1000 501.72c1.24 278.13-221.61 504.6-497.73 505.86C226.12 1008.84 1.26 784.39.01 506.26S221.6 1.66 497.77.39C773.88-.83 998.75 223.6 1000 501.72"/><path fill="#4BCC00" d="M753.58 323.78c-36.3-10.57-73.87-25.6-111.98-40.75-2.2-9.61-10.64-21.59-27.77-36.28-24.88-21.75-71.63-21.17-112.01-11.56-44.59-10.57-88.64-14.34-130.92-4.12C25.2 327.02 221.2 561.01 94.25 796.3c18.07 38.57 217.37 223.89 494.43 203.32 0 0-96.33-233.15 121.07-345.1 176.34-90.76 303.73-259.32 43.79-330.78z"/><path fill="#35AF00" d="M494.5 233.78c30.96 12.37 141.78 51.75 190.68 66.53-55.32-79.54-128.37-76.67-190.67-66.53"/><path fill="white" d="M525.76 379.88c0 53.8-43.3 97.37-96.67 97.37s-96.68-43.57-96.68-97.37 43.3-97.33 96.68-97.33c53.37 0 96.67 43.57 96.67 97.33"/><path fill="#4BCC00" d="M874.56 520c-78.3 55.6-167.43 97.75-293.77 97.75-59.13 0-71.14-63.3-110.23-32.27-20.2 16.02-91.33 51.84-147.81 49.13-56.98-2.74-147.93-36.09-173.5-157.45-10.12 121.36-15.27 210.8-60.54 313.27C199.84 953.75 393.6 1035 588.67 999.66c-20.95-147.38 106.94-291.71 178.99-365.58 27.27-27.97 79.55-73.63 106.9-114.08"/><ellipse cx="469.83" cy="379.21" fill="#0D1217" rx="56.73" ry="79.42"/><path fill="white" d="m469.83 379.2-68.07-45.38v90.77z"/></g></svg>`

// Verbatim copy of assets/images/geckoterminal-logo.svg (official GT logo symbol).
const GECKOTERMINAL_LOGO_XML = `<svg width="104" height="105" viewBox="0 0 104 105" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M72.7535 12.7C68.5956 5.28093 60.7657 0.629263 52.2622 0.485855V0.485855C43.4949 0.337999 35.306 5.0017 30.9971 12.6385L27.6079 18.6453C25.4524 22.4655 22.2873 25.6189 18.4592 27.7603L12.416 31.1407C4.94515 35.3196 0.279412 43.1746 0.183728 51.7343L0.174533 52.5569C0.0767894 61.3009 4.76162 69.4003 12.3898 73.6754L18.1745 76.9174C22.0155 79.07 25.1873 82.2418 27.34 86.0828L30.5819 91.8675C34.8571 99.4957 42.9565 104.181 51.7004 104.083L52.6102 104.073C61.1232 103.977 68.943 99.3616 73.1397 91.9544L76.8634 85.3822C79.026 81.5653 82.1972 78.4172 86.0298 76.2827L91.5028 73.2346C99.2042 68.9453 103.919 60.765 103.771 51.951V51.951C103.627 43.4482 98.9768 35.662 91.5584 31.5045L85.3806 28.0422C81.5396 25.8895 78.3678 22.7177 76.2152 18.8767L72.7535 12.7Z" fill="#7556F6"/><path d="M72.434 35.3464C69.3801 34.4571 66.2179 33.1922 63.0111 31.9176C62.8262 31.1085 62.1154 30.1004 60.6745 28.8644C58.5802 27.0344 54.6466 27.0825 51.2485 27.8916C47.4966 27.0023 43.7893 26.6844 40.2318 27.5448C11.1408 35.6193 27.1881 56.1735 16.5061 75.9728C31.3278 84.1555 29.6261 92.1506 57.3342 92.9274C57.3342 92.9274 50.4516 72.5983 68.7458 63.1786C83.5845 55.5407 94.3048 41.3566 72.4308 35.3432L72.434 35.3464Z" fill="#B7A2FF"/><path d="M82.6151 51.8587C76.0261 56.5365 68.5255 60.0841 57.8945 60.0841C52.9185 60.0841 51.908 54.7578 48.6183 57.368C46.9193 58.7164 40.9328 61.7311 36.1799 61.5032C31.3856 61.272 23.7319 58.466 21.5802 48.2533C21.7016 58.534 21.3892 67.4381 16.4965 75.9862C22.2309 76.7562 29.9242 91.7739 32.9589 95.3061C41.5044 105.253 49.1779 104.624 57.6453 103.52C55.8825 91.1178 67.5564 67.6738 73.6194 61.4582C75.9145 59.1049 80.3135 55.2619 82.6151 51.8587Z" fill="#B7A2FF"/><path d="M50.4665 27.8765C53.071 28.9175 62.5821 32.0853 66.6971 33.3288C62.4956 26.3573 56.1285 26.7596 50.4665 27.8765Z" fill="#AC94FF"/><path d="M53.2631 40.0689C53.2631 44.5957 49.6195 48.2621 45.1281 48.2621C40.6366 48.2621 36.9931 44.5957 36.9931 40.0689C36.9931 35.542 40.6366 31.8788 45.1281 31.8788C49.6195 31.8788 53.2631 35.5452 53.2631 40.0689Z" fill="white"/><ellipse cx="48.557" cy="40.0106" rx="4.77371" ry="6.6832" fill="black"/><path d="M48.5571 40.0097L42.8286 36.1908V43.8287L48.5571 40.0097Z" fill="white"/></svg>`

const COINGECKO_URL = 'https://www.coingecko.com/?utm_source=sniff&utm_medium=referral'
const GECKOTERMINAL_URL = 'https://www.geckoterminal.com/?utm_source=sniff&utm_medium=referral'

export default function Attribution({
  compact = false,
  showCoinGecko = true,
  showGeckoTerminal = true,
  textColor = '#8CA396',
  style,
}: AttributionProps) {
  if (!showCoinGecko && !showGeckoTerminal) return null

  // v3.1: sizes raised 18 -> 24 / 14 -> 20. The brand guide requires the
  // symbol to stay legible ("never utilize it at sizes smaller than the
  // specified dimensions") and to be shown with clearspace and pride, not
  // crammed at 18px/14px. 24px default keeps the coin ~19px with the
  // viewBox clearspace; compact (share card) 20px keeps the coin ~16px.
  const logoSize = compact ? 20 : 24
  const fontSize = compact ? 10 : 12

  const open = (url: string) => () => {
    void Linking.openURL(url)
  }

  return (
    <View style={[styles.container, style]}>
      {showCoinGecko ? (
        <Pressable
          style={styles.row}
          onPress={open(COINGECKO_URL)}
          accessibilityRole="link"
          accessibilityLabel="Data powered by CoinGecko — opens coingecko.com"
        >
          <SvgXml xml={COINGECKO_SYMBOL_XML} width={logoSize} height={logoSize} />
          <Text style={[styles.label, { color: textColor, fontSize }]}>Data powered by CoinGecko</Text>
        </Pressable>
      ) : null}
      {showGeckoTerminal ? (
        <Pressable
          style={styles.row}
          onPress={open(GECKOTERMINAL_URL)}
          accessibilityRole="link"
          accessibilityLabel="On-chain data powered by GeckoTerminal — opens geckoterminal.com"
        >
          <SvgXml xml={GECKOTERMINAL_LOGO_XML} width={logoSize} height={logoSize} />
          <Text style={[styles.label, { color: textColor, fontSize }]}>On-chain data powered by GeckoTerminal</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-start',
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontWeight: '600',
  },
})
