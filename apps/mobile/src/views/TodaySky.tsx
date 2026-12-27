import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, tones, type ThemeMode } from '@daynori/design-tokens';
import { skyFor, type SkyHour } from '@daynori/domain';
import { Icon } from '@daynori/ui-mobile';

export type TodayPlace = 'files' | 'calendar' | 'expenses' | 'all-features';

const SKY: Record<SkyHour, { back: string; ink: string; sun: string }> = {
  morning: { back: '#CFE6FF', ink: '#12305E', sun: '#FFC93C' },
  day: { back: '#1D5BD0', ink: '#FFFFFF', sun: '#FFD35C' },
  evening: { back: '#4A3380', ink: '#FFFFFF', sun: '#FFAE5C' },
  night: { back: '#12244F', ink: '#FFFFFF', sun: '#F1F5FF' },
};

/** The greeting, over a sky that follows the time of day, with Nori's message box. */
export function TodaySky({
  themeMode,
  now,
  timeZone,
  onOpenNori,
}: {
  themeMode: ThemeMode;
  now: Date;
  timeZone: string;
  onOpenNori?: (action: 'write' | 'talk') => void;
}) {
  const palette = colors[themeMode];
  const { hour, greeting } = skyFor(
    Number(now.toLocaleTimeString('en-GB', { hour: '2-digit', timeZone }).slice(0, 2))
  );
  const sky = SKY[hour];
  return (
    <View style={[styles.sky, { backgroundColor: sky.back }]}>
      {[
        { size: 250, opacity: 0.12 },
        { size: 192, opacity: 0.24 },
        { size: 148, opacity: 1 },
      ].map((ring) => (
        <View
          key={ring.size}
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 40 - ring.size / 2,
            right: 48 - ring.size / 2,
            width: ring.size,
            height: ring.size,
            borderRadius: ring.size / 2,
            opacity: ring.opacity,
            backgroundColor: sky.sun,
          }}
        />
      ))}
      <Text style={[styles.date, { color: sky.ink }]}>
        {now.toLocaleDateString(undefined, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          timeZone,
        })}
      </Text>
      <Text accessibilityRole="header" style={[styles.greeting, { color: sky.ink }]}>
        {greeting}
      </Text>
      {onOpenNori && (
        <View style={[styles.bar, { backgroundColor: palette.surface }]}>
          <Pressable
            testID="today-tell-nori"
            accessibilityRole="button"
            accessibilityLabel="Tell Nori anything"
            onPress={() => onOpenNori('write')}
            style={styles.write}
          >
            <Text style={{ fontSize: 16, color: palette.text.secondary }}>
              What’s on your mind?
            </Text>
          </Pressable>
          <Pressable
            testID="today-talk-to-nori"
            accessibilityRole="button"
            accessibilityLabel="Talk to Nori"
            onPress={() => onOpenNori('talk')}
            style={({ pressed }) => [
              styles.talk,
              {
                backgroundColor: palette.action.primary,
                transform: [{ scale: pressed ? 0.92 : 1 }],
              },
            ]}
          >
            <Icon name="microphone" size={20} color={palette.action.label} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const PLACES = [
  { id: 'files', label: 'Files', icon: 'folder', tone: 'violet' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar', tone: 'coral' },
  { id: 'expenses', label: 'Expenses', icon: 'wallet', tone: 'green' },
  { id: 'all-features', label: 'More', icon: 'tools', tone: 'sun' },
] as const;

export function TodayPlaces({
  themeMode,
  onOpen,
}: {
  themeMode: ThemeMode;
  onOpen: (place: TodayPlace) => void;
}) {
  return (
    <View style={styles.places}>
      {PLACES.map((place) => {
        const tone = tones[place.tone][themeMode];
        return (
          <Pressable
            key={place.id}
            testID={`today-place-${place.id}`}
            accessibilityRole="button"
            accessibilityLabel={place.label}
            onPress={() => onOpen(place.id)}
            style={({ pressed }) => [styles.place, { transform: [{ scale: pressed ? 0.93 : 1 }] }]}
          >
            <View style={[styles.placeIcon, { backgroundColor: tone.soft }]}>
              <Icon name={place.icon} size={24} color={tone.ink} />
            </View>
            <Text
              numberOfLines={1}
              style={{ color: colors[themeMode].text.primary, fontSize: 13, fontWeight: '600' }}
            >
              {place.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { overflow: 'hidden', padding: 18, paddingTop: 22, borderRadius: 32, marginBottom: 20 },
  date: { fontSize: 15, fontWeight: '600' },
  greeting: {
    marginTop: 4,
    marginBottom: 24,
    maxWidth: 230,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -1,
  },
  bar: { flexDirection: 'row', alignItems: 'center', borderRadius: 29 },
  write: { flex: 1, minHeight: 56, justifyContent: 'center', paddingLeft: 20 },
  talk: {
    width: 48,
    height: 48,
    marginRight: 4,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  places: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  place: { flex: 1, alignItems: 'center', gap: 8 },
  placeIcon: {
    width: '100%',
    height: 60,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
