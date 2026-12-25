import { Icon } from './Icon.js';
import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, touchTargets, type ThemeMode } from '@daynori/design-tokens';
import { subscribeAndroidKeyboardInsets } from './androidInsets.js';
import brandSymbol from '../assets/daynori-symbol.png';

export type MobileTab = 'today' | 'plan' | 'library' | 'journal';

export interface MobileNavigationBarProps {
  currentTab: MobileTab;
  onSelectTab: (tab: MobileTab) => void;
  themeMode?: ThemeMode;
  /** When set, only these primary tabs render (e.g. Journal hidden → three tabs). */
  visibleTabs?: readonly MobileTab[];
  /** Adds the Nori button in the middle of the bar. */
  onPressNori?: () => void;
  /** Extra bottom inset (gesture/nav bar). Keyboard height is tracked separately. */
  bottomInset?: number;
  testID?: string;
}

interface TabConfig {
  key: MobileTab;
  label: string;
  icon: string;
}

const TABS: TabConfig[] = [
  { key: 'today', label: 'Today', icon: 'sun' },
  { key: 'plan', label: 'Plan', icon: 'clipboard' },
  { key: 'library', label: 'Library', icon: 'library' },
  { key: 'journal', label: 'Journal', icon: 'book' },
];

export const MobileNavigationBar: React.FC<MobileNavigationBarProps> = ({
  currentTab,
  onSelectTab,
  themeMode = 'light',
  visibleTabs,
  onPressNori,
  bottomInset = 0,
  testID = 'mobile-nav-bar',
}) => {
  const palette = colors[themeMode];
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const tabs =
    visibleTabs && visibleTabs.length > 0
      ? TABS.filter((tab) => visibleTabs.includes(tab.key))
      : TABS;

  useEffect(() => subscribeAndroidKeyboardInsets((s) => setKeyboardHeight(s.keyboardHeight)), []);

  // Hide bottom nav while the IME is open so Save/fields stay reachable.
  if (keyboardHeight > 0) {
    return null;
  }

  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      accessibilityLabel="Main organizer navigation"
      style={[
        styles.container,
        {
          backgroundColor: palette.surface,
          borderTopColor: palette.border.subtle,
          paddingBottom: Math.max(spacing.xs, bottomInset),
        },
      ]}
    >
      {tabs.map((tab, index) => {
        const isSelected = currentTab === tab.key;
        const noriButton =
          onPressNori && index === Math.ceil(tabs.length / 2) ? (
            <Pressable
              testID="nav-nori"
              accessibilityRole="button"
              accessibilityLabel="Tell Nori"
              onPress={onPressNori}
              style={[styles.nori, { backgroundColor: palette.action.subtle }]}
            >
              <Image
                source={brandSymbol}
                accessible={false}
                resizeMode="contain"
                style={[
                  styles.noriMark,
                  themeMode === 'dark' ? { tintColor: palette.action.primary } : null,
                ]}
              />
            </Pressable>
          ) : null;
        return (
          <React.Fragment key={tab.key}>
            {noriButton}
            <Pressable
              testID={`nav-tab-${tab.key}`}
              accessibilityRole="tab"
              accessibilityLabel={`${tab.label} tab`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelectTab(tab.key)}
              style={({ pressed }) => [
                styles.tabItem,
                {
                  backgroundColor: pressed ? palette.surfaceRaised : 'transparent',
                },
              ]}
            >
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: isSelected ? palette.action.subtle : 'transparent',
                  },
                ]}
              >
                <Icon
                  name={tab.icon}
                  color={isSelected ? palette.action.primary : palette.text.secondary}
                />
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  {
                    color: isSelected ? palette.action.primary : palette.text.secondary,
                    fontWeight: isSelected ? '700' : '500',
                  },
                ]}
              >
                {tab.label}
              </Text>
              {isSelected && (
                <View
                  style={[styles.activeIndicator, { backgroundColor: palette.action.primary }]}
                />
              )}
            </Pressable>
          </React.Fragment>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  tabItem: {
    flex: 1,
    minHeight: touchTargets.mobileMin, // 48dp minimum touch target
    minWidth: touchTargets.mobileMin,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    paddingVertical: 4,
    paddingHorizontal: 2,
    position: 'relative',
  },
  nori: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noriMark: { width: 28, height: 28 },
  iconWrap: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  tabIcon: {
    fontSize: 18,
    marginBottom: 2,
  },
  tabLabel: {
    fontSize: 12,
  },
  activeIndicator: {
    position: 'absolute',
    bottom: 1,
    width: 24,
    height: 3,
    borderRadius: 1.5,
  },
});
