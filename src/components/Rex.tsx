// Rex v3 — PROFILE GECKO. v2 read as a FROG on the founder's phone:
// front view, two eyes on a wide flat head + smile. v3 turns the head
// 90 degrees: pointed snout to the side, ONE eye on the side of the
// head, long jaw line — the pose of the founder's reference gecko head
// (facing right). The reference is pose/direction ONLY — Rex stays our
// own code-drawn character (same v2 palette, thick tail, gripping
// toes). Pure profile: one eye, no second-eye sliver, so it reads as a
// gecko at 32px, not a frog. Same API as v2 (mood/size/withRing) and
// the same 5 moods; geometry matches gen_rex5.py, verified by rendering
// the SVGs to PNG at 64px and 32px before this file was written.
// Official character: Rex, the GeckoTerminal gecko — sharp, analytical.
// No official mascot artwork is redrawn or copied (Brand Kit has logos only).

import { useEffect } from 'react'
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg'
import Animated, { useAnimatedProps, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'

export type RexMood = 'idle' | 'scanning' | 'safe' | 'caution' | 'danger'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

interface RexProps {
  mood?: RexMood
  size?: number
  withRing?: boolean
}

// --- profile geometry (same numbers as gen_rex5.py) ---

// Vertical slit pupil (gecko): a thin zigzag diamond. Same generator
// as the preview script; computed here so the four eye kinds cannot
// drift out of sync by hand-copying.
function slitPupilD(cx: number, cy: number, w: number, h: number): string {
  const f = (n: number) => Number(n.toFixed(1))
  return (
    `M${cx} ${f(cy - h)} L${f(cx + w * 0.9)} ${f(cy - h * 0.55)} L${f(cx + w * 0.4)} ${f(cy - h * 0.25)} ` +
    `L${f(cx + w)} ${cy} L${f(cx + w * 0.4)} ${f(cy + h * 0.25)} L${f(cx + w * 0.9)} ${f(cy + h * 0.55)} ` +
    `L${cx} ${f(cy + h)} L${f(cx - w * 0.9)} ${f(cy + h * 0.55)} L${f(cx - w * 0.4)} ${f(cy + h * 0.25)} ` +
    `L${f(cx - w)} ${cy} L${f(cx - w * 0.4)} ${f(cy - h * 0.25)} L${f(cx - w * 0.9)} ${f(cy - h * 0.55)} Z`
  )
}

// Crest spikes along the dome / back of the head.
function spikePaths(scale: number): [string, string] {
  const f = (n: number) => Number(n.toFixed(1))
  const h1 = 16 * scale
  const h2 = 18 * scale
  return [
    `M120 ${f(72 - h1 * 0.4)} L128 ${f(72 - h1)} L138 68 Z`,
    `M140 ${f(64 - h2 * 0.4)} L150 ${f(64 - h2)} L158 62 Z`,
  ]
}

// Head, profile facing right: LOW, LONG and WIDE (1.58:1, like the
// reference gecko head) — the back of the skull slopes down-forward
// into the shoulders at ~45 deg, so there is no vertical neck column.
// Snout tip (212,92), jaw/throat merge into the body top.
const HEAD_PATH =
  'M78 148 C74 120 84 94 106 78 C126 64 150 58 172 62 ' +
  'C192 66 208 78 212 92 C204 104 190 112 174 118 ' +
  'C160 124 148 132 142 142 L140 148 Z'

const AURA: Record<RexMood, { color: string; opacity: number }> = {
  idle: { color: '#19412D', opacity: 0.55 },
  scanning: { color: '#33C0FF', opacity: 0.3 },
  safe: { color: '#00A83E', opacity: 0.32 },
  caution: { color: '#FFDD33', opacity: 0.3 },
  danger: { color: '#FF3A33', opacity: 0.34 },
}

const TILT: Record<RexMood, number> = { idle: 0, scanning: -4, safe: 0, caution: 3, danger: 0 }

const SPIKE: Record<RexMood, number> = { idle: 1.0, scanning: 1.0, safe: 0.9, caution: 1.0, danger: 1.5 }

const EYE_CX = 160
const EYE_CY = 88

function RexBrow({ mood }: { mood: RexMood }) {
  switch (mood) {
    case 'scanning':
    case 'caution':
      return <Path d="M138 72 L180 62" fill="none" stroke="#0D1217" strokeWidth={3} strokeLinecap="round" />
    case 'safe':
      return (
        <Path d="M138 68 Q160 60 182 68" fill="none" stroke="#0D1217" strokeWidth={2.5} strokeLinecap="round" opacity={0.6} />
      )
    case 'danger':
      return <Path d="M136 76 L178 60" fill="none" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
    default:
      return (
        <Path d="M138 68 Q160 60 182 68" fill="none" stroke="#0D1217" strokeWidth={3} strokeLinecap="round" opacity={0.85} />
      )
  }
}

function RexEye({ mood }: { mood: RexMood }) {
  switch (mood) {
    case 'scanning':
      return (
        <>
          <Path d="M140 88 Q160 74 180 88 Q160 102 140 88 Z" fill="#FFFFFF" />
          <Path d={slitPupilD(EYE_CX, EYE_CY, 2.0, 12.0)} fill="#0D1217" />
          <Circle cx={155} cy={81} r={3} fill="#FFFFFF" />
        </>
      )
    case 'safe':
      // Happy closed eye: one upward arc, no white / pupil.
      return <Path d="M140 88 Q160 72 180 88" fill="none" stroke="#0D1217" strokeWidth={4.5} strokeLinecap="round" />
    case 'caution':
      return (
        <>
          <Path d="M140 88 Q160 76 180 88 Q160 98 140 88 Z" fill="#FFFFFF" />
          <Path d={slitPupilD(EYE_CX, EYE_CY, 3.0, 10.0)} fill="#0D1217" />
          <Circle cx={154} cy={81} r={2.8} fill="#FFFFFF" />
        </>
      )
    case 'danger':
      return (
        <>
          <Path d="M140 88 Q160 67 180 88 Q160 109 140 88 Z" fill="#FFFFFF" />
          <Path d={slitPupilD(EYE_CX, EYE_CY, 2.0, 15.0)} fill="#0D1217" />
          <Circle cx={153} cy={78} r={3.2} fill="#FFFFFF" />
        </>
      )
    default:
      return (
        <>
          <Path d="M140 88 Q160 70 180 88 Q160 106 140 88 Z" fill="#FFFFFF" />
          <Path d={slitPupilD(EYE_CX, EYE_CY, 3.8, 13.0)} fill="#0D1217" />
          <Circle cx={154} cy={79} r={3.2} fill="#FFFFFF" />
        </>
      )
  }
}

function RexMouth({ mood }: { mood: RexMood }) {
  switch (mood) {
    case 'scanning':
    case 'caution':
      return <Path d="M162 113 L202 102" fill="none" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
    case 'safe':
      return <Path d="M160 112 Q182 120 202 102" fill="none" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
    case 'danger':
      return <Ellipse cx={184} cy={108} rx={7} ry={9} fill="#0D1217" />
    default:
      return <Path d="M202 102 Q182 112 160 113" fill="none" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
  }
}

export function Rex({ mood = 'idle', size = 120, withRing = false }: RexProps) {
  const bob = useSharedValue(0)
  const blink = useSharedValue(1)

  useEffect(() => {
    bob.value = withRepeat(withTiming(1, { duration: 1800 }), -1, true)
  }, [bob])

  useEffect(() => {
    const t = setInterval(() => {
      blink.value = withTiming(0.1, { duration: 70 })
      setTimeout(() => {
        blink.value = withTiming(1, { duration: 120 })
      }, 140)
    }, 3400)
    return () => clearInterval(t)
  }, [blink])

  const bobProps = useAnimatedProps(() => ({
    cy: 132 + bob.value * 3,
  }))

  const aura = AURA[mood]
  const [spike1, spike2] = spikePaths(SPIKE[mood])

  return (
    <Svg width={size} height={size} viewBox="0 0 240 240">
      {withRing && (
        <>
          <Circle cx={120} cy={120} r={112} fill="none" stroke="#A6EF5F" strokeOpacity={0.25} strokeWidth={2} />
          <Circle cx={120} cy={120} r={96} fill="none" stroke="#A6EF5F" strokeOpacity={0.12} strokeWidth={1.5} strokeDasharray="3 6" />
        </>
      )}
      <Defs>
        {/* userSpaceOnUse so head / body / tail share ONE vertical
            gradient — the neck seam vanishes. */}
        <LinearGradient id="bodyGrad" gradientUnits="userSpaceOnUse" x1={0} y1={40} x2={0} y2={232}>
          <Stop offset={0} stopColor="#4CAF6D" />
          <Stop offset={1} stopColor="#2E7D46" />
        </LinearGradient>
        <RadialGradient id="bellyGrad" cx={0.5} cy={0.35} r={0.75}>
          <Stop offset={0} stopColor="#CDEFA0" />
          <Stop offset={1} stopColor="#8FCB6B" />
        </RadialGradient>
        <RadialGradient id="aura" cx={0.5} cy={0.5} r={0.5}>
          <Stop offset={0} stopColor={aura.color} stopOpacity={aura.opacity} />
          <Stop offset={1} stopColor={aura.color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={120} cy={132} r={112} fill="url(#aura)" />
      <G rotation={TILT[mood]} originX={120} originY={132}>
        {/* tail: thick, curling up the LEFT side (snout points right) */}
        <Path
          d="M64 204 C34 196 20 170 28 144 C34 124 50 116 60 126 C68 134 64 146 54 148 C44 150 40 140 46 132"
          fill="none"
          stroke="url(#bodyGrad)"
          strokeWidth={20}
          strokeLinecap="round"
        />
        <Path d="M48 168 Q54 160 52 150" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        <Path d="M40 190 Q48 184 48 174" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        {/* body */}
        <Path d="M56 232 C56 178 82 136 120 134 C154 132 180 172 184 232 Z" fill="url(#bodyGrad)" />
        <Ellipse cx={118} cy={200} rx={34} ry={25} fill="url(#bellyGrad)" opacity={0.85} />
        <Circle cx={104} cy={196} r={2.2} fill="#2C7A3F" opacity={0.4} />
        <Circle cx={128} cy={202} r={2.2} fill="#2C7A3F" opacity={0.4} />
        {/* feet gripping the body's front lower edge */}
        <G stroke="#3D9E57" strokeWidth={7} strokeLinecap="round">
          <Path d="M80 212 L68 226 M80 212 L80 228 M80 212 L92 226" />
          <Path d="M158 212 L146 226 M158 212 L158 228 M158 212 L170 226" />
        </G>
        <Circle cx={68} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={80} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={92} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={146} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={158} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={170} cy={227} r={4.5} fill="#B9E986" />
        {/* head: PROFILE facing right, low and long on the shoulders */}
        <Path d={spike1} fill="#2C7A3F" />
        <Path d={spike2} fill="#2C7A3F" />
        <Path
          d={HEAD_PATH}
          fill="url(#bodyGrad)"
          {...(mood === 'danger' ? { stroke: '#FF3A33', strokeWidth: 2, strokeOpacity: 0.5 } : {})}
        />
        {/* snout ridge + nostril + ear */}
        <Path d="M166 68 Q188 74 202 86" fill="none" stroke="#2C7A3F" strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
        <Circle cx={198} cy={94} r={2.6} fill="#0D1217" opacity={0.7} />
        <Circle cx={128} cy={110} r={2.5} fill="#0D1217" opacity={0.55} />
        <RexBrow mood={mood} />
        <RexEye mood={mood} />
        {mood === 'scanning' && (
          <>
            <Circle cx={160} cy={88} r={26} fill="none" stroke="#A6EF5F" strokeWidth={2} opacity={0.7} />
            <Circle cx={160} cy={88} r={32} fill="none" stroke="#A6EF5F" strokeWidth={1.2} strokeDasharray="2 7" opacity={0.45} />
          </>
        )}
        <RexMouth mood={mood} />
      </G>
    </Svg>
  )
}

// One-line narration from Rex, in his sharp analyst voice. Plain words only.
export function rexLine(mood: RexMood, symbol?: string): string {
  switch (mood) {
    case 'scanning':
      return 'Reading the chain. Liquidity, holders, authorities, every trade.'
    case 'safe':
      return symbol
        ? `${symbol} checks out. The numbers hold up, but I keep watching.`
        : 'The numbers hold up. I keep watching anyway.'
    case 'caution':
      return symbol
        ? `${symbol} has weak spots. Read the reasons before you touch it.`
        : 'Weak spots found. Read the reasons before you touch it.'
    case 'danger':
      return symbol
        ? `${symbol} smells wrong. The data says walk away.`
        : 'This one smells wrong. The data says walk away.'
    default:
      return 'Point the lens at a token QR, or paste an address. I do the sniffing.'
  }
}
