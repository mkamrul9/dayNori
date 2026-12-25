import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { colors, TONE_NAMES, tones, type ThemeMode, type ToneName } from '@daynori/design-tokens';
import { Icon, MobileButton } from '@daynori/ui-mobile';
import { MOBILE_SETTINGS_GROUPS, type MobileSettingsGroupId } from '../settings/settingsGroups.js';
import { NoriFigure } from './NoriFigure';

export interface SettingsHubViewProps {
  themeMode: ThemeMode;
  onOpenGroup: (id: MobileSettingsGroupId) => void;
  onClose: () => void;
  onToggleTheme?: () => void;
  noriWanders?: boolean;
  onChangeNoriWanders?: (next: boolean) => void;
  onReplayGuide?: () => void;
  testID?: string;
}

export function SettingsHubView({
  themeMode,
  onOpenGroup,
  onClose,
  onToggleTheme,
  noriWanders = true,
  onChangeNoriWanders,
  onReplayGuide,
  testID = 'settings-hub',
}: SettingsHubViewProps) {
  const palette = colors[themeMode];
  const card = {
    backgroundColor: palette.surface,
    borderColor: themeMode === 'dark' ? palette.border.subtle : 'transparent',
  };
  const chip = (tone: ToneName, icon: string) => (
    <View
      style={[styles.chip, { backgroundColor: tones[tone][themeMode].soft }]}
      importantForAccessibility="no-hide-descendants"
    >
      <Icon name={icon} color={tones[tone][themeMode].ink} />
    </View>
  );
  const words = (title: string, detail: string) => (
    <View style={{ flex: 1 }}>
      <Text style={{ color: palette.text.primary, fontSize: 16, fontWeight: '600' }}>{title}</Text>
      <Text style={{ color: palette.text.secondary, fontSize: 14, marginTop: 1 }}>{detail}</Text>
    </View>
  );
  const pressed = ({ pressed: down }: { pressed: boolean }) => [
    styles.row,
    down && { backgroundColor: palette.surfaceRaised },
  ];

  return (
    <ScrollView
      testID={testID}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.headerRow}>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.text.primary }]}>
          Settings
        </Text>
        <MobileButton
          variant="subtle"
          themeMode={themeMode}
          onPress={onClose}
          accessibilityLabel="Close settings"
        >
          Done
        </MobileButton>
      </View>

      {onReplayGuide && (
        <Pressable
          testID="settings-replay-guide"
          accessibilityRole="button"
          accessibilityLabel="Show me how it works. A one-minute guide with Nori"
          onPress={onReplayGuide}
          style={({ pressed: down }) => [styles.hero, { transform: [{ scale: down ? 0.98 : 1 }] }]}
        >
          <View style={styles.heroNori}>
            <NoriFigure mood="wave" size={48} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Show me how it works</Text>
            <Text style={styles.heroText}>A one-minute guide with Nori</Text>
          </View>
          <Icon name="chevron-right" color="#FFFFFF" />
        </Pressable>
      )}

      <View style={[styles.card, card]}>
        {onToggleTheme && (
          <View style={styles.row}>
            {chip('violet', themeMode === 'dark' ? 'moon' : 'sun')}
            {words('Dark theme', 'Easier on your eyes at night')}
            <Switch
              accessibilityLabel="Dark theme"
              value={themeMode === 'dark'}
              onValueChange={onToggleTheme}
              trackColor={{ true: palette.action.primary, false: palette.border.strong }}
              thumbColor="#FFFFFF"
            />
          </View>
        )}
        {onChangeNoriWanders && (
          <View style={styles.row}>
            {chip('sun', 'sparkle')}
            {words('Nori walks around', 'Drag Nori anywhere, or tap to talk')}
            <Switch
              testID="settings-nori-wanders"
              accessibilityLabel="Nori walks around"
              value={noriWanders}
              onValueChange={onChangeNoriWanders}
              trackColor={{ true: palette.action.primary, false: palette.border.strong }}
              thumbColor="#FFFFFF"
            />
          </View>
        )}
      </View>

      <View testID="settings-groups-card" style={[styles.card, card]}>
        {MOBILE_SETTINGS_GROUPS.map((group, index) => (
          <Pressable
            key={group.id}
            testID={`settings-group-${group.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${group.title}. ${group.description}`}
            onPress={() => onOpenGroup(group.id)}
            style={pressed}
          >
            {chip(TONE_NAMES[index % TONE_NAMES.length]!, group.icon)}
            {words(group.title, group.description)}
            <Icon name="chevron-right" size={18} color={palette.text.muted} />
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 32, fontWeight: '800', letterSpacing: -1 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 28,
    backgroundColor: '#1D5BD0',
  },
  heroNori: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '700' },
  heroText: { color: '#FFFFFF', fontSize: 14, marginTop: 2 },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#16284A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  chip: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
