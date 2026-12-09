// Rex — the GeckoTerminal gecko, our own code-drawn character in the app's
// dark abyss style. Named role only: Rex is the sharp analyst hunter from the
// official CoinGecko / GeckoTerminal rebrand (Gekko is CoinGecko's playful
// data gecko; Rex is GeckoTerminal's sharp, analytical one). No official
// mascot artwork is redrawn or copied — no official mascot art files exist in
// the Brand Kit (logos only). This drawing is ours.
//
// Moods: idle (calm, eyes scanning), scanning (eyes darting, tongue out),
// safe (relaxed, slight smile), caution (one brow raised, narrowed eyes),
// danger (wide eyes, alert). Drawn with react-native-svg.

import { useEffect } from 'react'
import Svg, { Circle, Ellipse, Path } from 'react-native-svg'
import Animated, { useAnimatedProps, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'

export type RexMood = 'idle' | 'scanning' | 'safe' | 'caution' | 'danger'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

interface RexProps {
  mood?: RexMood
  size?: number
  withRing?: boolean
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
    cy: 78 + bob.value * 3,
  }))

  const pupilY = mood === 'scanning' ? -2 : mood === 'danger' ? -3 : 0
  const pupilX = mood === 'scanning' ? 2 : 0
  const eyeScale = mood === 'danger' ? 1.15 : mood === 'caution' ? 0.85 : 1
  const mouthPath =
    mood === 'safe'
      ? 'M52 96 Q64 104 76 96'
      : mood === 'caution'
        ? 'M52 98 Q64 94 76 98'
        : mood === 'danger'
          ? 'M58 98 Q64 104 70 98'
          : 'M54 97 Q64 101 74 97'
  const body = mood === 'danger' ? '#2FE08A' : '#37E08F'
  const belly = '#0B3D2E'

  return (
    <Svg width={size} height={size} viewBox="0 0 128 128">
      {withRing && (
        <>
          <Circle cx="64" cy="64" r="58" fill="none" stroke="#00E887" strokeOpacity="0.25" strokeWidth="1.5" />
          <Circle cx="64" cy="64" r="48" fill="none" stroke="#00E887" strokeOpacity="0.12" strokeWidth="1" strokeDasharray="3 6" />
        </>
      )}
      {/* tail curl */}
      <Path d="M92 96 Q112 100 110 84 Q108 72 96 78" fill="none" stroke={body} strokeWidth="7" strokeLinecap="round" />
      {/* body */}
      <Ellipse cx="64" cy="92" rx="30" ry="24" fill={body} />
      <Ellipse cx="64" cy="98" rx="18" ry="13" fill={belly} opacity="0.55" />
      {/* head */}
      <Circle cx="64" cy="58" r="30" fill={body} />
      {/* head ridges */}
      <Path d="M44 36 Q52 30 58 36" fill="none" stroke="#0B3D2E" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      <Path d="M70 36 Q76 30 84 36" fill="none" stroke="#0B3D2E" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      {/* eyes */}
      <Ellipse cx="50" cy="52" rx="10" ry={10 * eyeScale} fill="#EFFFF6" />
      <Ellipse cx="78" cy="52" rx="10" ry={10 * eyeScale} fill="#EFFFF6" />
      <AnimatedCircle cx={50 + pupilX} cy={52 + pupilY} r="4.5" fill="#04121A" animatedProps={bobProps} />
      <Circle cx={78 + pupilX} cy={52 + pupilY} r="4.5" fill="#04121A" />
      <Circle cx={51.5 + pupilX} cy={50.5 + pupilY} r="1.4" fill="#FFFFFF" />
      <Circle cx={79.5 + pupilX} cy={50.5 + pupilY} r="1.4" fill="#FFFFFF" />
      {/* caution brow */}
      {mood === 'caution' && (
        <Path d="M68 40 L86 44" stroke="#04121A" strokeWidth="2.5" strokeLinecap="round" />
      )}
      {/* nostrils */}
      <Circle cx="58" cy="72" r="1.6" fill="#04121A" opacity="0.6" />
      <Circle cx="70" cy="72" r="1.6" fill="#04121A" opacity="0.6" />
      {/* mouth */}
      <Path d={mouthPath} fill="none" stroke="#04121A" strokeWidth="2.5" strokeLinecap="round" />
      {/* tongue while scanning */}
      {mood === 'scanning' && (
        <Path d="M64 99 Q64 110 58 114 M64 99 Q64 110 70 114" fill="none" stroke="#FF6B7A" strokeWidth="2.5" strokeLinecap="round" />
      )}
      {/* feet */}
      <Ellipse cx="44" cy="114" rx="9" ry="4.5" fill={body} />
      <Ellipse cx="84" cy="114" rx="9" ry="4.5" fill={body} />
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
