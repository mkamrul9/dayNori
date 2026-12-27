import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { colors, TONE_NAMES, tones, type ThemeMode } from '@daynori/design-tokens';
import { Icon, MobileButton } from '@daynori/ui-mobile';
import {
  getDefaultFeaturePersonalization,
  sanitizeAndMigrateFeaturePersonalization,
  searchFeatureDirectory,
  toast,
  type FeatureAuthContext,
  type FeatureDefinition,
  type FeaturePersonalization,
  type FeatureReleaseContext,
} from '@daynori/domain';

export interface AllFeaturesSheetProps {
  themeMode: ThemeMode;
  isAuthenticated: boolean;
  hasWorkspace: boolean;
  isOperator?: boolean;
  personalization?: FeaturePersonalization;
  onClose: () => void;
  onOpenDestination: (mobileDestination: string) => void;
  onChangePersonalization?: (next: FeaturePersonalization) => void | Promise<void>;
}

const RELEASE: FeatureReleaseContext = {
  platform: 'android',
  corePreview: false,
  production: typeof __DEV__ !== 'undefined' ? !__DEV__ : true,
  moduleReleased: { vault: false, drive: false, rooms: false, billing: false, assistant: false },
  capabilityKnown: true,
};

const toggled = (ids: readonly string[], id: string) =>
  ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];

/** Everything the app can do, one tile each. Customise swaps the tiles' tap for pin and hide. */
export function AllFeaturesSheet({
  themeMode,
  isAuthenticated,
  hasWorkspace,
  isOperator = false,
  personalization = getDefaultFeaturePersonalization(),
  onClose,
  onOpenDestination,
  onChangePersonalization,
}: AllFeaturesSheetProps) {
  const palette = colors[themeMode];
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const shown = useMemo(() => {
    const auth: FeatureAuthContext = {
      authenticated: isAuthenticated,
      hasWorkspaceMembership: hasWorkspace,
      isPlatformOperator: isOperator,
      privilegeKnown: true,
    };
    return searchFeatureDirectory(query, RELEASE, auth, personalization, {
      includeHiddenForRestore: true,
    }).filter(
      ({ feature, eligibility }) =>
        feature.id !== 'all-features' &&
        feature.category !== 'developer' &&
        (isEditing ? eligibility.canPin || eligibility.canHide : !eligibility.personallyHidden)
    );
  }, [query, personalization, isAuthenticated, hasWorkspace, isOperator, isEditing]);

  const columns = Math.max(2, Math.floor((Math.min(width, 760) - 32) / 190));
  const tileWidth = (Math.min(width, 760) - 32 - 12 * (columns - 1)) / columns;

  const change = async (
    feature: FeatureDefinition,
    list: 'pinnedFeatureIds' | 'hiddenFeatureIds',
    done: string
  ) => {
    if (isSaving || !onChangePersonalization) return;
    setIsSaving(true);
    try {
      await onChangePersonalization(
        sanitizeAndMigrateFeaturePersonalization({
          ...personalization,
          [list]: toggled(personalization[list], feature.id),
        })
      );
      toast(`${feature.label} ${done}`);
    } catch {
      toast(`${feature.label} couldn’t be changed. Check your connection and try again.`, {
        tone: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View
      style={[styles.root, { backgroundColor: palette.background }]}
      testID="all-features-sheet"
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close All features"
          onPress={onClose}
          style={styles.close}
        >
          <Icon name="chevron-left" size={24} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.text.primary }]}>
          All features
        </Text>
        {onChangePersonalization ? (
          <MobileButton
            variant="subtle"
            themeMode={themeMode}
            onPress={() => setIsEditing((on) => !on)}
          >
            {isEditing ? 'Done' : 'Customise'}
          </MobileButton>
        ) : null}
      </View>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search features"
        accessibilityLabel="Search features"
        placeholderTextColor={palette.text.secondary}
        style={[styles.search, { color: palette.text.primary, backgroundColor: palette.surface }]}
      />
      <ScrollView contentContainerStyle={styles.grid} keyboardShouldPersistTaps="handled">
        {shown.length === 0 ? (
          <Text style={{ color: palette.text.secondary, fontSize: 16 }}>
            Nothing matches. Try another word.
          </Text>
        ) : null}
        {shown.map(({ feature, eligibility }) => {
          const tone = tones[TONE_NAMES[feature.label.length % TONE_NAMES.length]!][themeMode];
          const hidden = eligibility.personallyHidden;
          const pinned = personalization.pinnedFeatureIds.includes(feature.id);
          const words = (
            <>
              <View style={[styles.chip, { backgroundColor: tone.soft }]}>
                <Icon name={feature.icon} size={22} color={tone.ink} />
              </View>
              <Text style={[styles.name, { color: palette.text.primary }]}>{feature.label}</Text>
              <Text style={[styles.detail, { color: palette.text.secondary }]}>
                {hidden ? 'Hidden by you' : feature.description}
              </Text>
            </>
          );
          const tile = [styles.tile, { width: tileWidth, backgroundColor: palette.surface }];
          if (!isEditing)
            return (
              <Pressable
                key={feature.id}
                accessibilityRole="button"
                accessibilityLabel={`Open ${feature.label}. ${feature.description}`}
                onPress={() => onOpenDestination(feature.mobileDestination)}
                style={({ pressed }) => [tile, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}
              >
                {words}
              </Pressable>
            );
          return (
            <View key={feature.id} style={tile}>
              {words}
              <View style={styles.actions}>
                {eligibility.canPin && !hidden ? (
                  <MobileButton
                    variant="subtle"
                    themeMode={themeMode}
                    disabled={isSaving}
                    accessibilityLabel={`${pinned ? 'Unpin' : 'Pin'} ${feature.label}`}
                    onPress={() =>
                      void change(
                        feature,
                        'pinnedFeatureIds',
                        pinned ? 'is no longer pinned' : 'is pinned'
                      )
                    }
                  >
                    {pinned ? 'Unpin' : 'Pin'}
                  </MobileButton>
                ) : null}
                {hidden || eligibility.canHide ? (
                  <MobileButton
                    variant="subtle"
                    themeMode={themeMode}
                    disabled={isSaving}
                    accessibilityLabel={`${hidden ? 'Show' : 'Hide'} ${feature.label}`}
                    onPress={() =>
                      void change(
                        feature,
                        'hiddenFeatureIds',
                        hidden ? 'is back' : 'is hidden. Everything in it is kept'
                      )
                    }
                  >
                    {hidden ? 'Show' : 'Hide'}
                  </MobileButton>
                ) : null}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 16 },
  close: { width: 52, height: 56, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 28, fontWeight: '800', letterSpacing: -0.8 },
  search: {
    alignSelf: 'center',
    width: '92%',
    maxWidth: 728,
    minHeight: 48,
    marginBottom: 12,
    paddingHorizontal: 18,
    borderRadius: 24,
    fontSize: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    padding: 16,
    paddingTop: 4,
    paddingBottom: 48,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  tile: { padding: 16, borderRadius: 24, gap: 3 },
  chip: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  name: { fontSize: 16, fontWeight: '700' },
  detail: { fontSize: 14, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
});
