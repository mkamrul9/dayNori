import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { colors, TONE_NAMES, tones, type ThemeMode } from '@daynori/design-tokens';
import { Icon, MobileButton, MobileModalSheet } from '@daynori/ui-mobile';
import {
  completeOnboarding,
  mergeOnboardingState,
  QUICK_GUIDE,
  skipOnboarding,
  validateOnboardingState,
  type OnboardingState,
} from '@daynori/domain';
import type { DaynoriApiClient } from '@daynori/api-client';
import type { LocalRepositoryPort } from '@daynori/sync';
import { NoriFigure, type NoriMood } from './NoriFigure';

export interface OnboardingSheetProps {
  visible: boolean;
  onClose: () => void;
  themeMode: ThemeMode;
  apiClient?: DaynoriApiClient;
  repository?: LocalRepositoryPort;
  userId?: string | null;
  isReplay?: boolean;
  testID?: string;
  onComplete?: () => void;
}

const MOODS: Record<(typeof QUICK_GUIDE)[number]['id'], NoriMood> = {
  hello: 'wave',
  say: 'idle',
  alarm: 'happy',
  places: 'walk',
  files: 'idle',
  ready: 'happy',
};

/** The first-run walkthrough: one idea per screen, led by Nori. */
export function OnboardingSheet({
  visible,
  onClose,
  themeMode,
  apiClient,
  repository,
  userId,
  isReplay = false,
  testID = 'onboarding-sheet',
  onComplete,
}: OnboardingSheetProps) {
  const palette = colors[themeMode];
  const [index, setIndex] = useState(0);
  const step = QUICK_GUIDE[index]!;
  const isLast = index === QUICK_GUIDE.length - 1;

  useEffect(() => {
    if (visible) setIndex(0);
  }, [visible]);
  useEffect(() => {
    if (visible)
      AccessibilityInfo.announceForAccessibility(
        `Step ${index + 1} of ${QUICK_GUIDE.length}. ${step.title}. ${step.body}`
      );
  }, [visible, index, step]);

  const finish = async (skipped: boolean) => {
    if (!isReplay && userId)
      await recordOnboarding(userId, repository, apiClient, (state) =>
        skipped ? skipOnboarding(state) : completeOnboarding(state)
      );
    if (onComplete) onComplete();
    else onClose();
  };

  return (
    <MobileModalSheet
      visible={visible}
      onClose={() => void finish(true)}
      title={step.title}
      themeMode={themeMode}
      testID={testID}
    >
      <View style={[styles.stage, { backgroundColor: tones.sun[themeMode].soft }]}>
        <NoriFigure mood={MOODS[step.id]} size={step.examples.length > 2 ? 76 : 116} />
      </View>
      <Text style={[styles.body, { color: palette.text.primary }]}>{step.body}</Text>
      {step.examples.map((example, i) => {
        const tone = tones[TONE_NAMES[i]!][themeMode];
        return (
          <View key={example.text} style={styles.example} accessible>
            <View style={[styles.chip, { backgroundColor: tone.soft }]}>
              <Icon name={example.icon} color={tone.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text.primary, fontSize: 16, fontWeight: '600' }}>
                {example.text}
              </Text>
              <Text style={{ color: palette.text.secondary, fontSize: 14 }}>{example.result}</Text>
            </View>
          </View>
        );
      })}
      <View style={styles.foot}>
        <View style={styles.dots} importantForAccessibility="no-hide-descendants">
          {QUICK_GUIDE.map((item, i) => (
            <View
              key={item.id}
              style={{
                width: i === index ? 22 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: i === index ? palette.action.primary : palette.border.strong,
              }}
            />
          ))}
        </View>
        <MobileButton
          variant="secondary"
          themeMode={themeMode}
          testID={index === 0 ? 'onboarding-skip' : 'onboarding-back'}
          onPress={() => (index === 0 ? void finish(true) : setIndex(index - 1))}
        >
          {index === 0 ? 'Skip' : 'Back'}
        </MobileButton>
        <MobileButton
          themeMode={themeMode}
          testID="onboarding-next"
          onPress={() => (isLast ? void finish(false) : setIndex(index + 1))}
        >
          {isLast ? 'Start' : 'Next'}
        </MobileButton>
      </View>
    </MobileModalSheet>
  );
}

/**
 * Keeps the result on this phone first, so the guide never returns after being closed offline,
 * and leaves it in the pending queue until the account has it too.
 */
async function recordOnboarding(
  userId: string,
  repository: LocalRepositoryPort | undefined,
  apiClient: DaynoriApiClient | undefined,
  mark: (state: OnboardingState) => OnboardingState
): Promise<void> {
  const snapshot = await repository?.getPreferenceSnapshot(userId).catch(() => null);
  const preferences: Record<string, unknown> = { ...(snapshot?.preferences ?? {}) };
  let state = mark(validateOnboardingState(preferences['onboarding']));
  let revision: number | undefined;
  let synced = false;
  for (let attempt = 0; apiClient && !synced && attempt < 3; attempt += 1) {
    try {
      const { data } = await apiClient.getUserPreferences();
      const saved = validateOnboardingState(data.preferences?.onboarding);
      revision = data.revision;
      state = mergeOnboardingState(mark(saved), saved);
      await apiClient.updateUserPreferences({
        preferences: { onboarding: state },
        expectedRevision: revision,
      });
      synced = true;
    } catch (error) {
      if (attempt === 2) console.warn('[Guide] Waiting to reach the account:', error);
    }
  }
  if (!repository) return;
  delete preferences['onboardingDraft'];
  const { onboarding: _done, ...pending } = (preferences['_pendingPreferences'] ?? {}) as Record<
    string,
    unknown
  >;
  if (!synced) {
    preferences['_pendingPreferences'] = { ...pending, onboarding: state };
    preferences['_pendingExpectedRevision'] = revision;
  } else if (Object.keys(pending).length > 0) {
    preferences['_pendingPreferences'] = pending;
  } else {
    delete preferences['_pendingPreferences'];
    delete preferences['_pendingExpectedRevision'];
  }
  await repository
    .savePreferenceSnapshot({
      userId,
      preferences: { ...preferences, onboarding: state },
      schemaVersion: 1,
      revision: snapshot?.revision || 1,
      updatedAt: new Date().toISOString(),
    })
    .catch((error: unknown) => console.warn('[Guide] Could not save on this phone:', error));
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    minHeight: 140,
    paddingVertical: 16,
    borderRadius: 24,
  },
  body: { fontSize: 17, lineHeight: 25, marginVertical: 16 },
  example: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  chip: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  dots: { flex: 1, flexDirection: 'row', gap: 6 },
});
