// SNIFF custom icon set v2 — "Hex-Chiseled Terminal".
// Converted from ui-revision-v2/icons/icon-{name}.svg (24x24 grid, drawn
// at a 48 viewBox, 3.5px soft-white strokes, round joins, 45-degree
// chamfer corners). One Bright Green #A6EF5F accent node per icon — Rex's
// vertical slit pupil. The accent node stays #A6EF5F whatever `color` is.
//
// API: <SniffIcon name="scan" size={24} color="#E8F5EE" />
// `color` is the stroke color; the accent node is always #A6EF5F.

import Svg, { Circle, G, Path, Rect } from 'react-native-svg'

export type SniffIconName =
  | 'scan'
  | 'deathwatch'
  | 'watchlist'
  | 'history'
  | 'wallet'
  | 'gallery'
  | 'trending'
  | 'search'
  | 'alert'
  | 'share'

export const SniffIconNames: SniffIconName[] = [
  'scan',
  'deathwatch',
  'watchlist',
  'history',
  'wallet',
  'gallery',
  'trending',
  'search',
  'alert',
  'share',
]

const ACCENT = '#A6EF5F'

interface SniffIconProps {
  name: SniffIconName
  size?: number
  color?: string
}

export function SniffIcon({ name, size = 24, color = '#E8F5EE' }: SniffIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <G fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
        {name === 'scan' && (
          <>
            <Path d="M10 16 V12 Q10 8 14 8 H18" />
            <Path d="M30 8 H34 Q38 8 38 12 V16" />
            <Path d="M38 32 V36 Q38 40 34 40 H30" />
            <Path d="M18 40 H14 Q10 40 10 36 V32" />
            <Circle cx={24} cy={24} r={9} strokeOpacity={0.45} />
            <Path d="M24 17 L26.6 20.5 L26.6 27.5 L24 31 L21.4 27.5 L21.4 20.5 Z" fill={ACCENT} stroke="none" />
            <Path d="M24 10 V6" strokeOpacity={0.5} />
          </>
        )}
        {name === 'deathwatch' && (
          <>
            <Path d="M12 10 L17 7 H31 L36 10 L38 20 Q38 26 33 28 L32 35 H28 V31 H20 V35 H16 L15 28 Q10 26 10 20 Z" />
            <Path d="M16 17 Q19.5 15 23 17 Q19.5 19.5 16 17 Z" fill={color} stroke="none" />
            <Path d="M25 17 Q28.5 15 32 17 Q28.5 19.5 25 17 Z" fill={color} stroke="none" />
            <Path d="M24 21 L22 25 H26 Z" fill={color} stroke="none" />
            <Path d="M20 31 V35 M24 31 V35 M28 31 V35" strokeOpacity={0.7} />
            <Path d="M24 37.5 L26.0 39.25 L26.0 42.75 L24 44.5 L22.0 42.75 L22.0 39.25 Z" fill={ACCENT} stroke="none" />
          </>
        )}
        {name === 'watchlist' && (
          <>
            <Path d="M6 24 Q24 10 42 24 Q24 38 6 24 Z" />
            <Circle cx={24} cy={24} r={7} />
            <Path d="M24 17 L26.6 20.5 L26.6 27.5 L24 31 L21.4 27.5 L21.4 20.5 Z" fill={ACCENT} stroke="none" />
            <Path d="M6 16 H10 M38 16 H42 M6 32 H10 M38 32 H42" strokeOpacity={0.6} />
          </>
        )}
        {name === 'history' && (
          <>
            <Path d="M40 24 A16 16 0 1 1 30 9.5" />
            <Path d="M30 6 L30 12 L24 9" />
            <Path d="M16 30 L21 25 L26 28 L32 20" />
            <Circle cx={32} cy={20} r={2.6} fill={ACCENT} stroke="none" />
          </>
        )}
        {name === 'wallet' && (
          <>
            <Path d="M8 14 L14 10 H38 Q40 10 40 14 V34 Q40 38 36 38 H12 Q8 38 8 34 Z" />
            <Path d="M8 18 H40" />
            <Path d="M30 18 L36 24" stroke={ACCENT} />
            <Circle cx={32} cy={28} r={3} fill={ACCENT} stroke="none" />
          </>
        )}
        {name === 'gallery' && (
          <>
            <Rect x={7} y={9} width={34} height={30} rx={2} />
            <Path d="M7 30 L17 20 L25 28 L31 22 L41 32" />
            <Circle cx={15} cy={16} r={2.4} fill={ACCENT} stroke="none" />
            <Path d="M35 33 h4 M37 31 v4" stroke={ACCENT} />
          </>
        )}
        {name === 'trending' && (
          <>
            <Path d="M10 38 V28 M20 38 V20 M30 38 V12" />
            <Circle cx={38} cy={14} r={3} fill={ACCENT} stroke="none" />
            <Path d="M36 22 Q40 24 42 28" strokeOpacity={0.5} />
          </>
        )}
        {name === 'search' && (
          <>
            <Circle cx={21} cy={21} r={12} />
            <Path d="M21 14 L23.6 17.5 L23.6 24.5 L21 28 L18.4 24.5 L18.4 17.5 Z" fill={ACCENT} stroke="none" />
            <Path d="M30 30 L40 40" />
          </>
        )}
        {name === 'alert' && (
          <>
            <Path d="M14 32 V22 Q14 12 24 12 Q34 12 34 22 V32 L38 36 H10 Z" />
            <Path d="M20 40 Q24 43 28 40" />
            <Path d="M24 19.5 L26.0 21.75 L26.0 26.25 L24 28.5 L22.0 26.25 L22.0 21.75 Z" fill={ACCENT} stroke="none" />
          </>
        )}
        {name === 'share' && (
          <>
            <Path d="M14 26 V36 Q14 38 16 38 H32 Q34 38 34 36 V26" />
            <Path d="M24 10 V28" />
            <Path d="M18 16 L24 10 L30 16" />
          </>
        )}
      </G>
    </Svg>
  )
}
