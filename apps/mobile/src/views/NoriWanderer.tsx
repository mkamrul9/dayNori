import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  PanResponder,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { colors, type ThemeMode } from '@daynori/design-tokens';
import {
  clampX,
  nextSpot,
  NORI_HEIGHT,
  NORI_TIPS,
  NORI_WIDTH,
  travelTime,
  type Spot,
} from '@daynori/domain';
import { NoriFigure, useMotionAllowed, type NoriMood } from './NoriFigure';

const NAP_AFTER_MS = 90_000;
const TIP_WIDTH = 220;

export interface NoriWandererProps {
  themeMode: ThemeMode;
  /** Distance from the bottom of the screen to the floor Nori walks on. */
  floor: number;
  onPress: () => void;
}

/**
 * Nori wanders above the navigation bar and a tap opens the chat. The labelled button in the
 * bar does the same thing, so this one is hidden from screen readers.
 */
export function NoriWanderer({ themeMode, floor, onPress }: NoriWandererProps) {
  const palette = colors[themeMode];
  const { width } = useWindowDimensions();
  const motion = useMotionAllowed();
  const position = useRef(new Animated.ValueXY({ x: clampX(width, width), y: 0 })).current;
  const spot = useRef<Spot>({ x: clampX(width, width), y: 0 });
  const held = useRef(false);
  const lastTouch = useRef(Date.now());
  const tipIndex = useRef(0);
  const press = useRef(onPress);
  press.current = onPress;
  const [mood, setMood] = useState<NoriMood>('idle');
  const [facing, setFacing] = useState<1 | -1>(1);
  const [tip, setTip] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const glide = useMemo(
    () => (to: Spot, duration: number) => {
      spot.current = to;
      Animated.timing(position, {
        toValue: { x: to.x, y: -to.y },
        duration,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }).start();
    },
    [position]
  );

  useEffect(() => {
    if (!motion || typing) return;
    let timer: ReturnType<typeof setTimeout>;
    const later = (step: () => void, ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(step, ms);
    };
    const settle = () => {
      setMood('idle');
      later(act, 3500 + Math.random() * 5000);
    };
    const act = () => {
      if (held.current) return later(act, 3000);
      setTip(null);
      if (Date.now() - lastTouch.current > NAP_AFTER_MS) {
        setMood('sleep');
        return later(act, 12_000);
      }
      if (Math.random() < 0.16) {
        setMood('wave');
        setTip(NORI_TIPS[tipIndex.current++ % NORI_TIPS.length]!);
        return later(settle, 6000);
      }
      const from = spot.current;
      const to = nextSpot(from, { width, floor: 0, ceiling: 0 }, []);
      const ms = travelTime(from, to);
      setFacing(to.x < from.x ? -1 : 1);
      setMood('walk');
      glide(to, ms);
      later(settle, ms);
    };
    later(act, 2500);
    return () => {
      clearTimeout(timer);
      position.stopAnimation();
    };
  }, [glide, motion, position, typing, width]);

  const pan = useMemo(() => {
    let start: Spot = { x: 0, y: 0 };
    let moved = false;
    const drop = () => {
      held.current = false;
      glide({ x: spot.current.x, y: 0 }, 420);
      setMood('happy');
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        held.current = true;
        moved = false;
        lastTouch.current = Date.now();
        position.stopAnimation((value) => {
          start = { x: value.x, y: -value.y };
          spot.current = start;
        });
      },
      onPanResponderMove: (_event, gesture) => {
        if (!moved && Math.hypot(gesture.dx, gesture.dy) < 6) return;
        if (!moved) {
          moved = true;
          setTip(null);
          setMood('held');
        }
        const next = {
          x: clampX(start.x + gesture.dx, width),
          y: Math.max(0, start.y - gesture.dy),
        };
        spot.current = next;
        position.setValue({ x: next.x, y: -next.y });
      },
      onPanResponderRelease: () => {
        if (!moved) press.current();
        drop();
      },
      onPanResponderTerminate: drop,
    });
  }, [glide, position, width]);

  if (typing) return null;
  const onRight = spot.current.x > width / 2;

  return (
    <Animated.View
      testID="nori-wanderer"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.nori, { bottom: floor, transform: position.getTranslateTransform() }]}
      {...pan.panHandlers}
    >
      {tip && (
        <View
          style={[
            styles.tip,
            { backgroundColor: palette.text.primary },
            onRight ? { right: 0 } : { left: 0 },
          ]}
        >
          <Text style={{ color: palette.background, fontSize: 14, lineHeight: 19 }}>{tip}</Text>
        </View>
      )}
      <View style={{ transform: [{ scaleX: facing }] }}>
        <NoriFigure mood={mood} size={NORI_WIDTH} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  nori: { position: 'absolute', left: 0, width: NORI_WIDTH, height: NORI_HEIGHT, zIndex: 90 },
  tip: {
    position: 'absolute',
    bottom: NORI_HEIGHT + 8,
    width: TIP_WIDTH,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
});
