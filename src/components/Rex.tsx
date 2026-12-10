// Rex v2 — PREVIEW ONLY, not wired into the app yet.
// Drop-in replacement for src/components/Rex.tsx (same API: mood/size/withRing).
// Own code-drawn SVG geometry, converted from ui-revision-v2/rex/rex-{mood}.svg.
// Wide flat-crown triangle head, big tall almond eyes with vertical slit pupils,
// small low mouth, thick attached tail, gripping toes. 5 moods, readable at 32px.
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

  return (
    <Svg width={size} height={size} viewBox="0 0 240 240">
      {withRing && (
        <>
          <Circle cx={120} cy={120} r={112} fill="none" stroke="#A6EF5F" strokeOpacity={0.25} strokeWidth={2} />
          <Circle cx={120} cy={120} r={96} fill="none" stroke="#A6EF5F" strokeOpacity={0.12} strokeWidth={1.5} strokeDasharray="3 6" />
        </>
      )}
      {mood === 'idle' && (
        <>
      <Defs >
        <LinearGradient id="bodyGrad" x1={0} y1={0} x2={0} y2={1}>
          <Stop offset={0} stopColor="#4CAF6D" />
          <Stop offset={1} stopColor="#2E7D46" />
        </LinearGradient>
        <RadialGradient id="bellyGrad" cx={0.5} cy={0.35} r={0.75}>
          <Stop offset={0} stopColor="#CDEFA0" />
          <Stop offset={1} stopColor="#8FCB6B" />
        </RadialGradient>
        <RadialGradient id="aura" cx={0.5} cy={0.5} r={0.5}>
          <Stop offset={0} stopColor="#19412D" stopOpacity={0.55} />
          <Stop offset={1} stopColor="#19412D" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={120} cy={132} r={112} fill="url(#aura)" />
      <G >
        <Path d="M178 206 C210 198 222 170 214 144 C208 124 192 116 182 126 C174 134 178 146 188 148 C198 150 202 140 196 132" fill="none" stroke="url(#bodyGrad)" strokeWidth={20} strokeLinecap="round" />
        <Path d="M204 170 Q210 162 208 152" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        <Path d="M196 192 Q204 186 204 176" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        <Path d="M56 232 C56 172 84 120 120 120 C156 120 184 172 184 232 Z" fill="url(#bodyGrad)" />
        <Ellipse cx={120} cy={198} rx={36} ry={26} fill="url(#bellyGrad)" opacity={0.85} />
        <Circle cx={106} cy={194} r={2.2} fill="#2C7A3F" opacity={0.4} />
        <Circle cx={126} cy={200} r={2.2} fill="#2C7A3F" opacity={0.4} />
        <G stroke="#3D9E57" strokeWidth={7} strokeLinecap="round">
          <Path d="M78 212 L66 226 M78 212 L78 228 M78 212 L90 226" />
          <Path d="M162 212 L150 226 M162 212 L162 228 M162 212 L174 226" />
        </G>
        <Circle cx={66} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={78} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={90} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={150} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={162} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={174} cy={227} r={4.5} fill="#B9E986" />
        <Path d="M88 40 L96 38 L104 51 Z" fill="#2C7A3F" />
        <Path d="M110 36 L120 34 L130 49 Z" fill="#2C7A3F" />
        <Path d="M136 40 L144 38 L152 51 Z" fill="#2C7A3F" />
        <Path d="M74 58 L166 58 L182 88 L168 114 L140 136 L100 136 L72 114 L58 88 Z" fill="url(#bodyGrad)" />
        <Path d="M120 96 L120 112" stroke="#2C7A3F" strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
        <Circle cx={111} cy={118} r={2.6} fill="#0D1217" opacity={0.7} />
        <Circle cx={129} cy={118} r={2.6} fill="#0D1217" opacity={0.7} />
        <Path d="M66 62 Q84 54 102 62" fill="none" stroke="#0D1217" strokeWidth={3} strokeLinecap="round" opacity={0.85} />
        <Path d="M138 62 Q156 54 174 62" fill="none" stroke="#0D1217" strokeWidth={3} strokeLinecap="round" opacity={0.85} />
        <Path d="M68 86 Q84 66 100 86 Q84 106 68 86 Z" fill="#FFFFFF" />
        <Path d="M84 73.0 L87.4 78.8 L85.5 82.8 L87.8 86 L85.5 89.2 L87.4 93.2 L84 99.0 L80.6 93.2 L82.5 89.2 L80.2 86 L82.5 82.8 L80.6 78.8 Z" fill="#0D1217" />
        <Circle cx={79} cy={77} r={3.2} fill="#FFFFFF" />
        <Path d="M140 86 Q156 66 172 86 Q156 106 140 86 Z" fill="#FFFFFF" />
        <Path d="M156 73.0 L159.4 78.8 L157.5 82.8 L159.8 86 L157.5 89.2 L159.4 93.2 L156 99.0 L152.6 93.2 L154.5 89.2 L152.2 86 L154.5 82.8 L152.6 78.8 Z" fill="#0D1217" />
        <Circle cx={151} cy={77} r={3.2} fill="#FFFFFF" />
        <Path d="M108 128 Q120 134 132 128" fill="none" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
      </G>
        </>
      )}
      {mood === 'scanning' && (
        <>
      <Defs >
        <LinearGradient id="bodyGrad" x1={0} y1={0} x2={0} y2={1}>
          <Stop offset={0} stopColor="#4CAF6D" />
          <Stop offset={1} stopColor="#2E7D46" />
        </LinearGradient>
        <RadialGradient id="bellyGrad" cx={0.5} cy={0.35} r={0.75}>
          <Stop offset={0} stopColor="#CDEFA0" />
          <Stop offset={1} stopColor="#8FCB6B" />
        </RadialGradient>
        <RadialGradient id="aura" cx={0.5} cy={0.5} r={0.5}>
          <Stop offset={0} stopColor="#33C0FF" stopOpacity={0.3} />
          <Stop offset={1} stopColor="#33C0FF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={120} cy={132} r={112} fill="url(#aura)" />
      <G rotation={-4} originX={120} originY={132}>
        <Path d="M178 206 C210 198 222 170 214 144 C208 124 192 116 182 126 C174 134 178 146 188 148 C198 150 202 140 196 132" fill="none" stroke="url(#bodyGrad)" strokeWidth={20} strokeLinecap="round" />
        <Path d="M204 170 Q210 162 208 152" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        <Path d="M196 192 Q204 186 204 176" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        <Path d="M56 232 C56 172 84 120 120 120 C156 120 184 172 184 232 Z" fill="url(#bodyGrad)" />
        <Ellipse cx={120} cy={198} rx={36} ry={26} fill="url(#bellyGrad)" opacity={0.85} />
        <Circle cx={106} cy={194} r={2.2} fill="#2C7A3F" opacity={0.4} />
        <Circle cx={126} cy={200} r={2.2} fill="#2C7A3F" opacity={0.4} />
        <G stroke="#3D9E57" strokeWidth={7} strokeLinecap="round">
          <Path d="M78 212 L66 226 M78 212 L78 228 M78 212 L90 226" />
          <Path d="M162 212 L150 226 M162 212 L162 228 M162 212 L174 226" />
        </G>
        <Circle cx={66} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={78} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={90} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={150} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={162} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={174} cy={227} r={4.5} fill="#B9E986" />
        <Path d="M88 40 L96 38 L104 51 Z" fill="#2C7A3F" />
        <Path d="M110 36 L120 34 L130 49 Z" fill="#2C7A3F" />
        <Path d="M136 40 L144 38 L152 51 Z" fill="#2C7A3F" />
        <Path d="M74 58 L166 58 L182 88 L168 114 L140 136 L100 136 L72 114 L58 88 Z" fill="url(#bodyGrad)" />
        <Path d="M120 96 L120 112" stroke="#2C7A3F" strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
        <Circle cx={111} cy={118} r={2.6} fill="#0D1217" opacity={0.7} />
        <Circle cx={129} cy={118} r={2.6} fill="#0D1217" opacity={0.7} />
        <Path d="M64 68 L104 50" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
        <Path d="M176 68 L136 50" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
        <Path d="M68 86 Q84 71 100 86 Q84 101 68 86 Z" fill="#FFFFFF" />
        <Path d="M88 74.0 L89.7 79.4 L88.8 83.0 L89.9 86 L88.8 89.0 L89.7 92.6 L88 98.0 L86.3 92.6 L87.2 89.0 L86.1 86 L87.2 83.0 L86.3 79.4 Z" fill="#0D1217" />
        <Circle cx={83} cy={79} r={3.2} fill="#FFFFFF" />
        <Path d="M140 86 Q156 71 172 86 Q156 101 140 86 Z" fill="#FFFFFF" />
        <Path d="M160 74.0 L161.7 79.4 L160.8 83.0 L161.9 86 L160.8 89.0 L161.7 92.6 L160 98.0 L158.3 92.6 L159.2 89.0 L158.1 86 L159.2 83.0 L158.3 79.4 Z" fill="#0D1217" />
        <Circle cx={155} cy={79} r={3.2} fill="#FFFFFF" />
        <Circle cx={156} cy={86} r={28} fill="none" stroke="#A6EF5F" strokeWidth={2} opacity={0.7} />
        <Circle cx={156} cy={86} r={34} fill="none" stroke="#A6EF5F" strokeWidth={1.2} strokeDasharray="2 7" opacity={0.45} />
        <Path d="M109 129 L131 129" fill="none" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
      </G>
        </>
      )}
      {mood === 'safe' && (
        <>
      <Defs >
        <LinearGradient id="bodyGrad" x1={0} y1={0} x2={0} y2={1}>
          <Stop offset={0} stopColor="#4CAF6D" />
          <Stop offset={1} stopColor="#2E7D46" />
        </LinearGradient>
        <RadialGradient id="bellyGrad" cx={0.5} cy={0.35} r={0.75}>
          <Stop offset={0} stopColor="#CDEFA0" />
          <Stop offset={1} stopColor="#8FCB6B" />
        </RadialGradient>
        <RadialGradient id="aura" cx={0.5} cy={0.5} r={0.5}>
          <Stop offset={0} stopColor="#00A83E" stopOpacity={0.32} />
          <Stop offset={1} stopColor="#00A83E" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={120} cy={132} r={112} fill="url(#aura)" />
      <G >
        <Path d="M178 206 C210 198 222 170 214 144 C208 124 192 116 182 126 C174 134 178 146 188 148 C198 150 202 140 196 132" fill="none" stroke="url(#bodyGrad)" strokeWidth={20} strokeLinecap="round" />
        <Path d="M204 170 Q210 162 208 152" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        <Path d="M196 192 Q204 186 204 176" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        <Path d="M56 232 C56 172 84 120 120 120 C156 120 184 172 184 232 Z" fill="url(#bodyGrad)" />
        <Ellipse cx={120} cy={198} rx={36} ry={26} fill="url(#bellyGrad)" opacity={0.85} />
        <Circle cx={106} cy={194} r={2.2} fill="#2C7A3F" opacity={0.4} />
        <Circle cx={126} cy={200} r={2.2} fill="#2C7A3F" opacity={0.4} />
        <G stroke="#3D9E57" strokeWidth={7} strokeLinecap="round">
          <Path d="M78 212 L66 226 M78 212 L78 228 M78 212 L90 226" />
          <Path d="M162 212 L150 226 M162 212 L162 228 M162 212 L174 226" />
        </G>
        <Circle cx={66} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={78} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={90} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={150} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={162} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={174} cy={227} r={4.5} fill="#B9E986" />
        <Path d="M88 42 L96 38 L104 52 Z" fill="#2C7A3F" />
        <Path d="M110 38 L120 34 L130 50 Z" fill="#2C7A3F" />
        <Path d="M136 42 L144 38 L152 52 Z" fill="#2C7A3F" />
        <Path d="M74 58 L166 58 L182 88 L168 114 L140 136 L100 136 L72 114 L58 88 Z" fill="url(#bodyGrad)" />
        <Path d="M120 96 L120 112" stroke="#2C7A3F" strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
        <Circle cx={111} cy={118} r={2.6} fill="#0D1217" opacity={0.7} />
        <Circle cx={129} cy={118} r={2.6} fill="#0D1217" opacity={0.7} />
        <Path d="M68 60 Q84 55 100 60" fill="none" stroke="#0D1217" strokeWidth={2.5} strokeLinecap="round" opacity={0.6} />
        <Path d="M140 60 Q156 55 172 60" fill="none" stroke="#0D1217" strokeWidth={2.5} strokeLinecap="round" opacity={0.6} />
        <Path d="M66 86 Q84 68 102 86" fill="none" stroke="#0D1217" strokeWidth={4.5} strokeLinecap="round" />
        <Path d="M138 86 Q156 68 174 86" fill="none" stroke="#0D1217" strokeWidth={4.5} strokeLinecap="round" />
        <Path d="M108 128 Q120 134 132 128" fill="none" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
      </G>
        </>
      )}
      {mood === 'caution' && (
        <>
      <Defs >
        <LinearGradient id="bodyGrad" x1={0} y1={0} x2={0} y2={1}>
          <Stop offset={0} stopColor="#4CAF6D" />
          <Stop offset={1} stopColor="#2E7D46" />
        </LinearGradient>
        <RadialGradient id="bellyGrad" cx={0.5} cy={0.35} r={0.75}>
          <Stop offset={0} stopColor="#CDEFA0" />
          <Stop offset={1} stopColor="#8FCB6B" />
        </RadialGradient>
        <RadialGradient id="aura" cx={0.5} cy={0.5} r={0.5}>
          <Stop offset={0} stopColor="#FFDD33" stopOpacity={0.3} />
          <Stop offset={1} stopColor="#FFDD33" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={120} cy={132} r={112} fill="url(#aura)" />
      <G rotation={3} originX={120} originY={132}>
        <Path d="M178 206 C210 198 222 170 214 144 C208 124 192 116 182 126 C174 134 178 146 188 148 C198 150 202 140 196 132" fill="none" stroke="url(#bodyGrad)" strokeWidth={20} strokeLinecap="round" />
        <Path d="M204 170 Q210 162 208 152" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        <Path d="M196 192 Q204 186 204 176" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        <Path d="M56 232 C56 172 84 120 120 120 C156 120 184 172 184 232 Z" fill="url(#bodyGrad)" />
        <Ellipse cx={120} cy={198} rx={36} ry={26} fill="url(#bellyGrad)" opacity={0.85} />
        <Circle cx={106} cy={194} r={2.2} fill="#2C7A3F" opacity={0.4} />
        <Circle cx={126} cy={200} r={2.2} fill="#2C7A3F" opacity={0.4} />
        <G stroke="#3D9E57" strokeWidth={7} strokeLinecap="round">
          <Path d="M78 212 L66 226 M78 212 L78 228 M78 212 L90 226" />
          <Path d="M162 212 L150 226 M162 212 L162 228 M162 212 L174 226" />
        </G>
        <Circle cx={66} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={78} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={90} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={150} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={162} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={174} cy={227} r={4.5} fill="#B9E986" />
        <Path d="M88 40 L96 38 L104 51 Z" fill="#2C7A3F" />
        <Path d="M110 36 L120 34 L130 49 Z" fill="#2C7A3F" />
        <Path d="M136 40 L144 38 L152 51 Z" fill="#2C7A3F" />
        <Path d="M74 58 L166 58 L182 88 L168 114 L140 136 L100 136 L72 114 L58 88 Z" fill="url(#bodyGrad)" />
        <Path d="M120 96 L120 112" stroke="#2C7A3F" strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
        <Circle cx={111} cy={118} r={2.6} fill="#0D1217" opacity={0.7} />
        <Circle cx={129} cy={118} r={2.6} fill="#0D1217" opacity={0.7} />
        <Path d="M66 62 Q84 58 102 62" fill="none" stroke="#0D1217" strokeWidth={3} strokeLinecap="round" />
        <Path d="M140 46 L152 60 L172 56" fill="none" stroke="#0D1217" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M68 89 Q84 80 100 89 Q84 94 68 89 Z" fill="#FFFFFF" />
        <Path d="M84 82.0 L85.9 84.7 L84.8 86.5 L86.1 88 L84.8 89.5 L85.9 91.3 L84 94.0 L82.1 91.3 L83.2 89.5 L81.9 88 L83.2 86.5 L82.1 84.7 Z" fill="#0D1217" />
        <Circle cx={79} cy={79} r={3} fill="#FFFFFF" />
        <Path d="M140 86 Q156 65 172 86 Q156 107 140 86 Z" fill="#FFFFFF" />
        <Path d="M158 72.5 L161.4 78.6 L159.5 82.6 L161.8 86 L159.5 89.4 L161.4 93.4 L158 99.5 L154.6 93.4 L156.5 89.4 L154.2 86 L156.5 82.6 L154.6 78.6 Z" fill="#0D1217" />
        <Circle cx={153} cy={77} r={3.2} fill="#FFFFFF" />
        <Path d="M109 129 L131 129" fill="none" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
      </G>
        </>
      )}
      {mood === 'danger' && (
        <>
      <Defs >
        <LinearGradient id="bodyGrad" x1={0} y1={0} x2={0} y2={1}>
          <Stop offset={0} stopColor="#4CAF6D" />
          <Stop offset={1} stopColor="#2E7D46" />
        </LinearGradient>
        <RadialGradient id="bellyGrad" cx={0.5} cy={0.35} r={0.75}>
          <Stop offset={0} stopColor="#CDEFA0" />
          <Stop offset={1} stopColor="#8FCB6B" />
        </RadialGradient>
        <RadialGradient id="aura" cx={0.5} cy={0.5} r={0.5}>
          <Stop offset={0} stopColor="#FF3A33" stopOpacity={0.34} />
          <Stop offset={1} stopColor="#FF3A33" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={120} cy={132} r={112} fill="url(#aura)" />
      <G >
        <Path d="M178 206 C210 198 222 170 214 144 C208 124 192 116 182 126 C174 134 178 146 188 148 C198 150 202 140 196 132" fill="none" stroke="url(#bodyGrad)" strokeWidth={20} strokeLinecap="round" />
        <Path d="M204 170 Q210 162 208 152" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        <Path d="M196 192 Q204 186 204 176" fill="none" stroke="#2C7A3F" strokeWidth={4.5} strokeLinecap="round" opacity={0.7} />
        <Path d="M56 232 C56 172 84 120 120 120 C156 120 184 172 184 232 Z" fill="url(#bodyGrad)" />
        <Ellipse cx={120} cy={198} rx={36} ry={26} fill="url(#bellyGrad)" opacity={0.85} />
        <Circle cx={106} cy={194} r={2.2} fill="#2C7A3F" opacity={0.4} />
        <Circle cx={126} cy={200} r={2.2} fill="#2C7A3F" opacity={0.4} />
        <G stroke="#3D9E57" strokeWidth={7} strokeLinecap="round">
          <Path d="M78 212 L66 226 M78 212 L78 228 M78 212 L90 226" />
          <Path d="M162 212 L150 226 M162 212 L162 228 M162 212 L174 226" />
        </G>
        <Circle cx={66} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={78} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={90} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={150} cy={227} r={4.5} fill="#B9E986" />
        <Circle cx={162} cy={229} r={4.5} fill="#B9E986" />
        <Circle cx={174} cy={227} r={4.5} fill="#B9E986" />
        <Path d="M88 31 L96 38 L104 47 Z" fill="#2C7A3F" />
        <Path d="M110 25 L120 34 L130 45 Z" fill="#2C7A3F" />
        <Path d="M136 31 L144 38 L152 47 Z" fill="#2C7A3F" />
        <Path d="M74 58 L166 58 L182 88 L168 114 L140 136 L100 136 L72 114 L58 88 Z" fill="url(#bodyGrad)" stroke="#FF3A33" strokeWidth={2} strokeOpacity={0.5} />
        <Path d="M120 96 L120 112" stroke="#2C7A3F" strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
        <Circle cx={111} cy={118} r={2.6} fill="#0D1217" opacity={0.7} />
        <Circle cx={129} cy={118} r={2.6} fill="#0D1217" opacity={0.7} />
        <Path d="M62 70 L106 48" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
        <Path d="M178 70 L134 48" stroke="#0D1217" strokeWidth={3.5} strokeLinecap="round" />
        <Path d="M66 86 Q84 63 102 86 Q84 109 66 86 Z" fill="#FFFFFF" />
        <Path d="M84 71.0 L85.8 77.8 L84.8 82.2 L86.0 86 L84.8 89.8 L85.8 94.2 L84 101.0 L82.2 94.2 L83.2 89.8 L82.0 86 L83.2 82.2 L82.2 77.8 Z" fill="#0D1217" />
        <Circle cx={79} cy={76} r={3.2} fill="#FFFFFF" />
        <Path d="M138 86 Q156 63 174 86 Q156 109 138 86 Z" fill="#FFFFFF" />
        <Path d="M156 71.0 L157.8 77.8 L156.8 82.2 L158.0 86 L156.8 89.8 L157.8 94.2 L156 101.0 L154.2 94.2 L155.2 89.8 L154.0 86 L155.2 82.2 L154.2 77.8 Z" fill="#0D1217" />
        <Circle cx={151} cy={76} r={3.2} fill="#FFFFFF" />
        <Ellipse cx={120} cy={130} rx={8} ry={10} fill="#0D1217" />
      </G>
        </>
      )}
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
