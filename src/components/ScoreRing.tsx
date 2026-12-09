// Score ring — an animated SVG arc with a count-up number. Used on the
// verdict reveal: the score climbs 0 to N while the screen floods with the
// verdict colour.

import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import { useState } from 'react'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

interface ScoreRingProps {
  score: number
  color: string
  size?: number
  stroke?: number
  duration?: number
}

export function ScoreRing({ score, color, size = 180, stroke = 12, duration = 1400 }: ScoreRingProps) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const progress = useSharedValue(0)
  const [shown, setShown] = useState(0)

  useEffect(() => {
    progress.value = withTiming(score / 100, { duration, easing: Easing.out(Easing.cubic) })
    const start = Date.now()
    const t = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(Math.round(eased * score))
      if (p >= 1) clearInterval(t)
    }, 40)
    return () => clearInterval(t)
  }, [score, duration, progress])

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: c * (1 - progress.value),
  }))

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} style={styles.svg}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#0E2A3F" strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          animatedProps={animatedProps}
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.center}>
        <Text style={[styles.score, { color }]}>{shown}</Text>
        <Text style={styles.of}>/ 100</Text>
        <Text style={styles.label}>SNIFF SCORE</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  svg: { position: 'absolute' },
  center: { alignItems: 'center' },
  score: { fontSize: 52, fontWeight: '800', lineHeight: 56 },
  of: { fontSize: 13, color: '#8FB8A8', fontWeight: '600' },
  label: { fontSize: 11, color: '#8FB8A8', letterSpacing: 3, marginTop: 4, fontWeight: '700' },
})
