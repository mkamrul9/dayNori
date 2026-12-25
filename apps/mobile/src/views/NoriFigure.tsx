import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

export type NoriMood = 'idle' | 'walk' | 'wave' | 'sleep' | 'held' | 'happy';

/** True once the system says motion is fine; still until then. */
export function useMotionAllowed(): boolean {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (active) setAllowed(!reduced);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) =>
      setAllowed(!reduced)
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return allowed;
}

/**
 * Nori drawn from plain views, matching the web figure: round body, blue wrap, and the bar
 * from the Daynori mark standing on top.
 */
export function NoriFigure({ mood = 'idle', size = 56 }: { mood?: NoriMood; size?: number }) {
  const u = size / 64;
  const beat = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(1)).current;
  const motion = useMotionAllowed();
  const walking = mood === 'walk';
  const asleep = mood === 'sleep';
  const smiling = mood === 'happy' || mood === 'wave' || mood === 'held';

  useEffect(() => {
    if (!motion) return;
    beat.setValue(0);
    const pace = walking || mood === 'wave' ? 230 : asleep ? 2400 : 1500;
    const step = (toValue: number) =>
      Animated.timing(beat, {
        toValue,
        duration: pace,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [beat, mood, motion, walking, asleep]);

  useEffect(() => {
    if (!motion) return;
    const lid = (toValue: number) =>
      Animated.timing(blink, { toValue, duration: 90, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([Animated.delay(4200), lid(0.1), lid(1)]));
    loop.start();
    return () => loop.stop();
  }, [blink, motion]);

  const between = (from: number | string, to: number | string) =>
    beat.interpolate({ inputRange: [0, 1], outputRange: [from, to] as string[] });
  const box = (left: number, top: number, width: number, height: number, radius: number) => ({
    position: 'absolute' as const,
    left: left * u,
    top: top * u,
    width: width * u,
    height: height * u,
    borderRadius: radius * u,
  });
  const lift = walking ? between(0, -5 * u) : 0;
  const drop = walking ? between(-5 * u, 0) : 0;

  return (
    <View
      style={{ width: size, height: 72 * u }}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <Animated.View
        style={[box(19, 58, 10, 11, 5), styles.leg, { transform: [{ translateY: lift }] }]}
      />
      <Animated.View
        style={[box(35, 58, 10, 11, 5), styles.leg, { transform: [{ translateY: drop }] }]}
      />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [
              { translateY: walking ? between(0, -2 * u) : between(0, 1 * u) },
              { rotate: walking ? between('-3deg', '3deg') : '0deg' },
            ],
          },
        ]}
      >
        <View style={[box(2, 37, 13, 8, 4), styles.arm]} />
        <Animated.View
          style={[
            box(49, 37, 13, 8, 4),
            styles.arm,
            mood === 'wave' && {
              transform: [
                { translateX: -4 * u },
                { translateY: -5 * u },
                { rotate: between('-35deg', '-75deg') },
              ],
            },
          ]}
        />
        <View style={[box(28.5, 1, 7, 12, 3.5), styles.sprout]} />
        <View style={[box(8, 9, 48, 53, 24), styles.body]}>
          <View style={[box(0, 36, 48, 18, 0), styles.wrap]} />
          <View style={[box(6, 4, 18, 10, 6), styles.shine]} />
        </View>
        <View style={[box(13, 34.4, 8, 5.2, 3), styles.cheek]} />
        <View style={[box(43, 34.4, 8, 5.2, 3), styles.cheek]} />
        {[21.3, 36.3].map((left) =>
          asleep ? (
            <View key={left} style={[box(left, 31, 6.4, 2.4, 1.2), styles.ink]} />
          ) : (
            <Animated.View
              key={left}
              style={[
                box(left, 25.6, 6.4, 8.8, 3.2),
                styles.ink,
                { transform: [{ scaleY: blink }] },
              ]}
            >
              <View style={[box(3.2, 1.6, 2.2, 2.2, 1.1), styles.glint]} />
            </Animated.View>
          )
        )}
        {smiling ? (
          <View
            style={[
              box(27, 36, 10, 5, 0),
              styles.laugh,
              { borderBottomLeftRadius: 5 * u, borderBottomRightRadius: 5 * u },
            ]}
          />
        ) : (
          <View
            style={[box(28.5, 34.5, 7, 5, 3.5), styles.smile, { borderBottomWidth: 2.2 * u }]}
          />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  leg: { backgroundColor: '#17489F' },
  arm: { backgroundColor: '#F2A90C' },
  sprout: { backgroundColor: '#1D5BD0' },
  body: { backgroundColor: '#FFC93C', overflow: 'hidden' },
  wrap: { backgroundColor: '#1D5BD0' },
  shine: { backgroundColor: '#FFE08A', transform: [{ rotate: '-24deg' }] },
  cheek: { backgroundColor: '#FF9A76' },
  ink: { backgroundColor: '#16202E' },
  glint: { backgroundColor: '#FFFFFF' },
  laugh: { backgroundColor: '#8A2F1B' },
  smile: { borderBottomColor: '#16202E' },
});
