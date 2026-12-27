/**
 * Stable Settings routes for Phase 70 grouped subpages.
 * Hub: /settings — subpages below remain bookmarkable deep links.
 */
export const SETTINGS_GROUPS = [
  {
    id: 'account',
    href: '/settings/account',
    title: 'Account',
    description: 'Sign-in and deleting your account',
    icon: 'user' as const,
    tone: 'blue' as const,
  },
  {
    id: 'appearance',
    href: '/settings/appearance',
    title: 'Look and reading',
    description: 'Text size, language and shortcuts',
    icon: 'sun' as const,
    tone: 'violet' as const,
  },
  {
    id: 'notifications',
    href: '/settings/notifications',
    title: 'Alarms and quiet hours',
    description: 'When Daynori may notify you',
    icon: 'bell' as const,
    tone: 'coral' as const,
  },
  {
    id: 'workspace',
    href: '/settings/workspace',
    title: 'Features and calendar',
    description: 'Choose what you see, time zone and week start',
    icon: 'sliders' as const,
    tone: 'green' as const,
  },
  {
    id: 'privacy',
    href: '/settings/privacy',
    title: 'Privacy and data',
    description: 'Hidden previews, export and recovery',
    icon: 'lock' as const,
    tone: 'slate' as const,
  },
  {
    id: 'help',
    href: '/settings/help',
    title: 'Help and feedback',
    description: 'Answers, support and ideas',
    icon: 'help' as const,
    tone: 'teal' as const,
  },
] as const;

export type SettingsGroupId = (typeof SETTINGS_GROUPS)[number]['id'];

export function getSettingsGroup(id: SettingsGroupId) {
  return SETTINGS_GROUPS.find((g) => g.id === id);
}
