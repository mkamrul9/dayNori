import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radii, spacing, type ThemeMode } from '@daynori/design-tokens';

export interface MobileCardProps {
  themeMode?: ThemeMode;
  variant?: 'subtle' | 'outlined' | 'elevated' | 'flat';
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessible?: boolean;
  accessibilityRole?: 'none' | 'summary' | 'button' | 'header';
  accessibilityLabel?: string;
}

/**
 * Calm, notebook-inspired native mobile card.
 * Supports subtle, outlined, elevated, and flat variants with native Android elevation.
 */
export const MobileCard: React.FC<MobileCardProps> = ({
  themeMode = 'light',
  variant = 'subtle',
  children,
  style,
  testID,
  accessible,
  accessibilityRole,
  accessibilityLabel,
}) => {
  const palette = colors[themeMode];

  let bg: string = palette.surface;
  // Cards lift off the page in light mode; in dark mode a hairline does that job better.
  let borderColor: string = themeMode === 'dark' ? palette.border.subtle : 'transparent';
  let elevation: number = 2;

  if (variant === 'flat') {
    bg = palette.surfaceRaised;
    borderColor = 'transparent';
    elevation = 0;
  } else if (variant === 'elevated') {
    bg = palette.surface;
    elevation = 4;
  } else if (variant === 'outlined') {
    bg = palette.surface;
    borderColor = palette.border.subtle;
    elevation = 0;
  }

  return (
    <View
      testID={testID}
      accessible={accessible}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.card,
        {
          backgroundColor: bg,
          borderColor,
          elevation,
          shadowColor: themeMode === 'dark' ? '#000000' : palette.text.primary,
          shadowOffset: { width: 0, height: elevation * 2 },
          shadowOpacity: elevation > 0 ? 0.08 : 0,
          shadowRadius: elevation * 4,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.base,
    marginVertical: spacing.xs,
  },
});
