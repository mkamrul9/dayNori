import type { MobileTab } from '@daynori/ui-mobile';
import type { MobileSettingsGroupId } from '../settings/settingsGroups.js';
import type { ActiveModal, LibraryFilter, PlanSubView } from './types.js';

/** Where a feature lives in this app. Every listed feature must have an entry here. */
export interface FeaturePlace {
  tab?: MobileTab;
  planSubView?: PlanSubView;
  libraryFilter?: LibraryFilter;
  modal?: ActiveModal;
  settingsGroup?: MobileSettingsGroupId;
}

const PLACES: Readonly<Record<string, FeaturePlace>> = {
  today: { tab: 'today' },
  plan: { tab: 'plan' },
  'plan/tasks': { tab: 'plan', planSubView: 'tasks' },
  'plan/routines': { tab: 'plan', planSubView: 'routines' },
  'plan/calendar': { tab: 'plan', planSubView: 'calendar' },
  library: { tab: 'library', libraryFilter: 'all' },
  'library/notes': { tab: 'library', libraryFilter: 'notes' },
  'library/files': { modal: 'files' },
  journal: { tab: 'journal' },
  search: { modal: 'search' },
  create: { modal: 'create' },
  expenses: { modal: 'expenses' },
  'custom-sections': { modal: 'custom-sections' },
  help: { modal: 'help-catalog' },
  support: { modal: 'support-feedback' },
  settings: { modal: 'settings' },
  'settings/notifications': { modal: 'settings', settingsGroup: 'notifications' },
  account: { modal: 'settings', settingsGroup: 'account' },
};

export const featurePlace = (destination: string): FeaturePlace | null =>
  PLACES[destination] ?? null;
