/**
 * Native Settings groups — Phase 71 parity with web ADR 0070 / settingsGroups.
 */
export const MOBILE_SETTINGS_GROUPS = [
  {
    id: 'account',
    title: 'Account',
    description: 'Sign-in and deleting your account',
    icon: 'user',
  },
  {
    id: 'appearance',
    title: 'Look and reading',
    description: 'Theme and text size',
    icon: 'sun',
  },
  {
    id: 'notifications',
    title: 'Alarms and quiet hours',
    description: 'When Daynori may notify you',
    icon: 'bell',
  },
  {
    id: 'workspace',
    title: 'Features and calendar',
    description: 'Choose what you see and when weeks start',
    icon: 'sliders',
  },
  {
    id: 'privacy',
    title: 'Privacy and data',
    description: 'Export, recovery and erasing data',
    icon: 'lock',
  },
  {
    id: 'help',
    title: 'Help and feedback',
    description: 'Answers, support and ideas',
    icon: 'help',
  },
] as const;

export type MobileSettingsGroupId = (typeof MOBILE_SETTINGS_GROUPS)[number]['id'];

export function getMobileSettingsGroup(id: MobileSettingsGroupId) {
  return MOBILE_SETTINGS_GROUPS.find((g) => g.id === id);
}

/** Operator overlays that return to Settings hub on Back (not shell). */
export const SETTINGS_NESTED_MODALS = new Set([
  'gallery',
  'vault-harness',
  'drive-connections',
  'rooms',
  'assistant',
  'billing',
  'expenses',
  'custom-sections',
  'sync-diagnostics',
  'recovery-export',
  'workspace-portability',
  'account-deletion',
  'all-features',
  'onboarding-replay',
  'help-catalog',
  'support-feedback',
  'account',
]);
