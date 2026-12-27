import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, tones, type ThemeMode } from '@daynori/design-tokens';
import { dismissToast, toastStore, type Toast } from '@daynori/domain';
import { Icon } from './Icon.js';

const ICON = { success: 'check', error: 'warning', info: 'info' } as const;

function ToastCard({ item, themeMode }: { item: Toast; themeMode: ThemeMode }) {
  const palette = colors[themeMode];
  const [shown] = useState(() => new Animated.Value(0));
  const ms = item.action ? 9000 : item.tone === 'error' ? 7000 : 3800;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    const rise = (duration: number) =>
      Animated.timing(shown, {
        toValue: 1,
        duration,
        easing: Easing.out(Easing.back(1.4)),
        useNativeDriver: true,
      }).start();
    AccessibilityInfo.isReduceMotionEnabled().then(
      (reduced) => rise(reduced ? 0 : 260),
      () => rise(0)
    );
    timer.current = setTimeout(() => dismissToast(item.id), ms);
    return () => clearTimeout(timer.current);
  }, [item.id, ms, shown]);

  const chip =
    item.tone === 'success'
      ? tones.green[themeMode].solid
      : item.tone === 'error'
        ? palette.status.danger
        : palette.action.primary;
  return (
    <Animated.View
      style={[
        styles.card,
        {
          backgroundColor: palette.text.primary,
          opacity: shown,
          transform: [
            { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) },
          ],
        },
      ]}
    >
      <View style={[styles.chip, { backgroundColor: chip }]}>
        <Icon name={ICON[item.tone]} size={15} color="#FFFFFF" />
      </View>
      <Text style={[styles.text, { color: palette.surface }]}>{item.message}</Text>
      {item.action ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            dismissToast(item.id);
            item.action?.run();
          }}
          style={styles.button}
        >
          <Text style={{ color: palette.surface, fontWeight: '700', fontSize: 15 }}>
            {item.action.label}
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss message"
        onPress={() => dismissToast(item.id)}
        style={styles.button}
      >
        <Icon name="x" size={16} color={palette.surface} />
      </Pressable>
    </Animated.View>
  );
}

/** Says what just happened, above the navigation bar. Mount once, over everything else. */
export function MobileToaster({ themeMode, bottom }: { themeMode: ThemeMode; bottom: number }) {
  const items = useSyncExternalStore(toastStore.subscribe, toastStore.read, toastStore.read);
  if (items.length === 0) return null;
  return (
    <View
      testID="toaster"
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      style={[styles.stack, { bottom }]}
    >
      {items.map((item) => (
        <ToastCard key={item.id} item={item} themeMode={themeMode} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 200,
    elevation: 24,
    gap: 8,
    alignItems: 'center',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 460,
    minHeight: 48,
    paddingLeft: 12,
    borderRadius: 24,
  },
  chip: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flexShrink: 1, fontSize: 15, lineHeight: 20, paddingVertical: 12 },
  button: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
