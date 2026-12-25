import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, type ThemeMode } from '@daynori/design-tokens';
import { Icon, MobileButton } from '@daynori/ui-mobile';
import symbol from '../../assets/brand/icon.png';

const PROMISES = [
  { icon: 'nori', text: 'Say or type anything. Nori puts it in the right place.' },
  { icon: 'bell', text: 'Mention a time and Nori sets the alarm.' },
  { icon: 'offline', text: 'Keeps working when you have no internet.' },
] as const;

interface WelcomeViewProps {
  themeMode: ThemeMode;
  /**
   * `checking` until the saved session has been read, then `signed_out`, or `preparing`
   * while a signed-in person's space is still opening on this phone.
   */
  state: 'checking' | 'signed_out' | 'preparing';
  message?: string | null;
  onOpenAccount: () => void;
}

/** Shown in place of the organizer until there is a real account to show. */
export function WelcomeView({ themeMode, state, message, onOpenAccount }: WelcomeViewProps) {
  const palette = colors[themeMode];

  if (state === 'checking') return <View testID="welcome-checking" style={styles.fill} />;

  if (state === 'preparing') {
    return (
      <View testID="welcome-preparing" style={[styles.fill, styles.centered]}>
        {!message && <ActivityIndicator size="large" color={palette.action.primary} />}
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.promise, { color: palette.text.secondary, textAlign: 'center' }]}
        >
          {message ?? 'Opening your space…'}
        </Text>
        <MobileButton variant="subtle" themeMode={themeMode} onPress={onOpenAccount}>
          Account
        </MobileButton>
      </View>
    );
  }

  return (
    <ScrollView testID="welcome-view" contentContainerStyle={styles.welcome}>
      <Image source={symbol} accessible={false} style={styles.symbol} />
      <Text accessibilityRole="header" style={[styles.title, { color: palette.text.primary }]}>
        Your day, in one place
      </Text>
      <View style={styles.promises}>
        {PROMISES.map(({ icon, text }) => (
          <View key={icon} style={styles.promiseRow}>
            <Icon name={icon} size={22} color={palette.action.primary} />
            <Text style={[styles.promise, { color: palette.text.secondary, flex: 1 }]}>{text}</Text>
          </View>
        ))}
      </View>
      <MobileButton themeMode={themeMode} onPress={onOpenAccount} testID="welcome-sign-in">
        Sign in or create an account
      </MobileButton>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: 24 },
  welcome: { flexGrow: 1, justifyContent: 'center', padding: 28, gap: 28 },
  symbol: { width: 84, height: 84, borderRadius: 20 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '700' },
  promises: { gap: 18 },
  promiseRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  promise: { fontSize: 16, lineHeight: 23 },
});
