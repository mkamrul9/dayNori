'use client';

import React, { useEffect, useState } from 'react';
import {
  completeOnboarding,
  mergeOnboardingState,
  QUICK_GUIDE,
  skipOnboarding,
  validateOnboardingState,
  type OnboardingState,
} from '@daynori/domain';
import { TONE_NAMES } from '@daynori/design-tokens';
import { Dialog, Icon } from '@daynori/ui-web';
import { useAuth } from './AuthContext';
import { useShell } from './ShellContext';
import { createWebApiClient } from '../data/webApiClient';
import { useNori } from '../nori/NoriContext';
import { NoriFigure, type NoriMood } from '../nori/NoriFigure';

export interface OnboardingTutorialProps {
  isOpen: boolean;
  onClose: () => void;
  isReplay?: boolean;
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
export function OnboardingTutorial({ isOpen, onClose, isReplay = false }: OnboardingTutorialProps) {
  const { themeMode } = useShell();
  const { user, csrfToken } = useAuth();
  const nori = useNori();
  const [index, setIndex] = useState(0);
  const step = QUICK_GUIDE[index]!;
  const isLast = index === QUICK_GUIDE.length - 1;

  useEffect(() => {
    if (isOpen) setIndex(0);
  }, [isOpen]);

  /** Closes at once. The record is kept on this device first, then sent to the account. */
  const finish = (skipped: boolean) => {
    onClose();
    if (isReplay || !user?.id) return;
    const mark = (state: OnboardingState) =>
      skipped ? skipOnboarding(state) : completeOnboarding(state);
    try {
      window.localStorage.setItem(
        `daynori:onboarding:${user.id}`,
        JSON.stringify({ step: 'completed', skipped })
      );
    } catch {
      // Private browsing can refuse storage; the account copy below still counts.
    }
    void recordOnAccount(csrfToken, mark);
  };

  if (!isOpen) return null;

  return (
    <Dialog isOpen onClose={() => finish(true)} title={step.title} themeMode={themeMode}>
      <div className="dn-guide" key={step.id}>
        <div className="dn-guide-stage" data-step={step.id}>
          <NoriFigure mood={MOODS[step.id]} size={step.examples.length > 2 ? 72 : 108} />
        </div>
        <p role="status" className="dn-guide-body">
          <span className="visually-hidden">
            Step {index + 1} of {QUICK_GUIDE.length}. {step.title}.{' '}
          </span>
          {step.body}
        </p>
        {step.examples.length > 0 && (
          <ul className="dn-guide-examples">
            {step.examples.map((example, i) => (
              <li key={example.text}>
                <span
                  className="dn-tone-chip"
                  style={{
                    background: `var(--tone-${TONE_NAMES[i]}-soft)`,
                    color: `var(--tone-${TONE_NAMES[i]}-ink)`,
                  }}
                >
                  <Icon name={example.icon} size={20} />
                </span>
                <span className="dn-setting-text">
                  <strong>{example.text}</strong>
                  <small>{example.result}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="dn-guide-foot">
        <span className="dn-guide-dots" aria-hidden="true">
          {QUICK_GUIDE.map((item, i) => (
            <i key={item.id} data-on={i === index || undefined} />
          ))}
        </span>
        {index > 0 && (
          <button type="button" className="dn-text-button" onClick={() => setIndex(index - 1)}>
            Back
          </button>
        )}
        {index === 0 && (
          <button
            type="button"
            className="dn-text-button"
            id="onboarding-skip-btn"
            onClick={() => finish(true)}
          >
            Skip
          </button>
        )}
        {isLast ? (
          <button
            type="button"
            className="dn-primary-button"
            id="onboarding-finish-btn"
            onClick={() => {
              finish(false);
              nori.open();
            }}
          >
            Talk to Nori
          </button>
        ) : (
          <button
            type="button"
            className="dn-primary-button"
            id="onboarding-next-btn"
            onClick={() => setIndex(index + 1)}
          >
            Next
          </button>
        )}
      </div>
    </Dialog>
  );
}

/** Another device may save preferences at the same moment, so re-read and retry on a conflict. */
async function recordOnAccount(
  csrfToken: string | null,
  mark: (state: OnboardingState) => OnboardingState
): Promise<void> {
  const client = createWebApiClient({ csrfToken });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const { data } = await client.getUserPreferences();
      const saved = validateOnboardingState(data.preferences?.onboarding);
      await client.updateUserPreferences({
        preferences: { onboarding: mergeOnboardingState(mark(saved), saved) },
        expectedRevision: data.revision,
      });
      return;
    } catch (error) {
      if (attempt === 2) console.warn('[Guide] Progress is saved on this device only:', error);
    }
  }
}
