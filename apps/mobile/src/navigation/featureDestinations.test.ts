import { FEATURE_DEFINITIONS } from '@daynori/domain';
import { expect, it } from 'vitest';
import { featurePlace } from './featureDestinations.js';

it('gives every feature a person can open somewhere to go', () => {
  const open = FEATURE_DEFINITIONS.filter(
    (feature) =>
      feature.directoryEntry &&
      !['gated', 'developer'].includes(feature.category) &&
      feature.id !== 'all-features'
  );
  expect(open.length).toBeGreaterThan(12);
  for (const feature of open) {
    const place = featurePlace(feature.mobileDestination);
    expect(place?.tab ?? place?.modal, feature.id).toBeTruthy();
  }
  expect(featurePlace('vault')).toBeNull();
});
