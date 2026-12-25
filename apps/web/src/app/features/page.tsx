'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@daynori/ui-web';
import { TONE_NAMES } from '@daynori/design-tokens';
import {
  getStepDefinition,
  getTourChapterDefinition,
  type FeatureDefinition,
} from '@daynori/domain';
import { useShell } from '../../components/ShellContext';
import { toast } from '../../feedback/toast';
import { useFeatureNavigation } from '../../navigation/useFeatureNavigation';
import { useNori } from '../../nori/NoriContext';
import { NoriFigure } from '../../nori/NoriFigure';
import { useTourOptional } from '../../tours/TourContext';
import { TourTarget } from '../../tours/TourTarget';

type Change = 'pin' | 'unpin' | 'hide' | 'restore';

const DONE: Record<Change, string> = {
  pin: 'is pinned to your menu',
  unpin: 'is no longer pinned',
  hide: 'is hidden. Everything in it is kept',
  restore: 'is back',
};

export default function AllFeaturesPage() {
  const tour = useTourOptional();
  const router = useRouter();
  const nori = useNori();
  const { openModal } = useShell();
  const {
    searchDirectory,
    hideFeature,
    restoreFeature,
    pinFeature,
    unpinFeature,
    personalization,
    saveStatus,
  } = useFeatureNavigation();
  const [query, setQuery] = useState('');
  const [isCustomising, setIsCustomising] = useState(false);
  // The guided tour points at the pin and hide buttons, so it needs them on screen.
  const chapter = tour?.activeChapter;
  const definition = tour?.activeChapterId ? getTourChapterDefinition(tour.activeChapterId) : null;
  const step =
    definition && chapter?.currentStepId
      ? getStepDefinition(definition, chapter.currentStepId)
      : null;
  const isEditing =
    isCustomising || Boolean(tour?.isPresenting && step?.targetId?.startsWith('features.'));

  const results = useMemo(
    () => searchDirectory(query).filter(({ feature }) => feature.id !== 'all-features'),
    [searchDirectory, query]
  );
  const shown = isEditing
    ? results.filter(({ eligibility }) => eligibility.canPin || eligibility.canHide)
    : results.filter(({ eligibility }) => !eligibility.personallyHidden);

  const change = async (kind: Change, feature: FeatureDefinition) => {
    const report = tour?.captureEvidence();
    const act = {
      pin: pinFeature,
      unpin: unpinFeature,
      hide: hideFeature,
      restore: restoreFeature,
    }[kind];
    const result = await act(feature.id);
    if (!result.success || !result.updated) {
      toast(`${feature.label} couldn’t be changed. Try again.`, { tone: 'error' });
      return;
    }
    toast(`${feature.label} ${DONE[kind]}`);
    const pinning = kind === 'pin' || kind === 'unpin';
    void report?.({
      type: 'preference_changed',
      preferenceRevision: result.updated.revision,
      preferenceKey: pinning
        ? 'featurePersonalization.pinnedFeatureIds'
        : 'featurePersonalization.hiddenFeatureIds',
      preferenceValue:
        kind === 'hide'
          ? `${feature.id}:hidden`
          : kind === 'restore'
            ? `${feature.id}:visible`
            : feature.id,
      expectedAction: pinning
        ? 'pin_module'
        : kind === 'hide'
          ? 'hide_journal_tab'
          : 'restore_module',
    });
  };

  const open = (feature: FeatureDefinition) => {
    if (feature.id === 'search') openModal('search');
    else if (feature.id === 'create') openModal('create');
    else router.push(feature.webPath);
  };

  return (
    <div className="dn-page">
      <header className="dn-page-head">
        <h1>All features</h1>
        <button
          type="button"
          className="dn-soft-button"
          aria-pressed={isEditing}
          data-tour-target="features.customise"
          onClick={() => setIsCustomising((on) => !on)}
        >
          {isEditing ? 'Done' : 'Customise'}
        </button>
      </header>

      <button type="button" className="dn-nori-card" onClick={() => nori.open()}>
        <NoriFigure mood="wave" size={64} />
        <span>
          <strong>Tell Nori</strong>
          <span>Say or type anything. Nori puts it in the right place.</span>
        </span>
      </button>

      <input
        type="search"
        className="dn-input"
        aria-label="Search features"
        placeholder="Search features"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      {shown.length === 0 ? (
        <p>Nothing matches “{query.trim()}”. Try another word.</p>
      ) : (
        <ul className="dn-tiles">
          {shown.map(({ feature, eligibility }) => {
            const tone = TONE_NAMES[feature.label.length % TONE_NAMES.length]!;
            const pinned = personalization.pinnedFeatureIds.includes(feature.id);
            const hidden = eligibility.personallyHidden;
            const words = (
              <>
                <span className="dn-tone-chip">
                  <Icon name={feature.icon} size={22} />
                </span>
                <strong>{feature.label}</strong>
                <span>{hidden ? 'Hidden by you' : feature.description}</span>
              </>
            );
            return (
              <li
                key={feature.id}
                style={
                  {
                    '--tone-soft': `var(--tone-${tone}-soft)`,
                    '--tone-ink': `var(--tone-${tone}-ink)`,
                  } as React.CSSProperties
                }
              >
                {isEditing ? (
                  <div className="dn-tile">
                    {words}
                    <span className="dn-tile-actions">
                      {eligibility.canPin && !hidden ? (
                        <button
                          type="button"
                          className="dn-soft-button"
                          data-tour-target="features.pin"
                          aria-pressed={pinned}
                          aria-label={`${pinned ? 'Unpin' : 'Pin'} ${feature.label}`}
                          disabled={saveStatus === 'saving'}
                          onClick={() => void change(pinned ? 'unpin' : 'pin', feature)}
                        >
                          {pinned ? 'Unpin' : 'Pin'}
                        </button>
                      ) : null}
                      {hidden || eligibility.canHide ? (
                        <button
                          type="button"
                          className="dn-soft-button"
                          data-tour-target={
                            feature.id === 'journal'
                              ? `features.${hidden ? 'restore' : 'hide'}.journal`
                              : undefined
                          }
                          aria-label={`${hidden ? 'Show' : 'Hide'} ${feature.label}`}
                          disabled={saveStatus === 'saving'}
                          onClick={() => void change(hidden ? 'restore' : 'hide', feature)}
                        >
                          {hidden ? 'Show' : 'Hide'}
                        </button>
                      ) : null}
                    </span>
                  </div>
                ) : (
                  <TourTarget id={`shell.nav.${feature.id}`}>
                    <button type="button" className="dn-tile" onClick={() => open(feature)}>
                      {words}
                    </button>
                  </TourTarget>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
