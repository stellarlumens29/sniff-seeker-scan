// Sonar pulse rings — expanding circles that fade, used on the scan screen
// while the camera is live and while Rex reads the chain. Dark abyss style:
// teal rings on near-black water.

import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

interface SonarRingProps {
  size?: number
  color?: string
  rings?: number
  duration?: number
}

function Ring({ size, color, delay, duration }: { size: number; color: string; delay: number; duration: number }) {
  const progress = useSharedValue(0)
  useEffect(() => {
    progress.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.out(Easing.ease) }), -1, false))
  }, [progress, delay, duration])

  const style = useAnimatedStyle(() => ({
    width: size * (0.25 + progress.value * 0.75),
    height: size * (0.25 + progress.value * 0.75),
    borderRadius: size,
    borderWidth: 2,
    borderColor: color,
    opacity: 0.9 * (1 - progress.value),
  }))

  return <Animated.View style={[styles.ring, style]} />
}

export function SonarRings({ size = 260, color = '#00E887', rings = 3, duration = 2200 }: SonarRingProps) {
  return (
    <View style={[styles.container, { width: size, height: size }]} pointerEvents="none">
      {Array.from({ length: rings }, (_, i) => (
        <Ring key={i} size={size} color={color} delay={(duration / rings) * i} duration={duration} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute' },
})
