/** Pages that show or save someone's own records, and what to say there before they sign in. */
export interface AccountPlace {
  path: string;
  name: string;
  title: string;
  detail: string;
}

const PLACES: readonly AccountPlace[] = [
  {
    path: '/today',
    name: 'Today',
    title: 'Your day, in one place',
    detail: 'Tell Nori what’s on your mind. It becomes tasks, events, notes and alarms.',
  },
  {
    path: '/plan/calendar',
    name: 'Calendar',
    title: 'See your whole week',
    detail: 'Sign in to add events and get an alarm before each one.',
  },
  {
    path: '/plan',
    name: 'Plan',
    title: 'Plan without the stress',
    detail: 'Sign in to keep your tasks and routines on every device.',
  },
  {
    path: '/library',
    name: 'Library',
    title: 'Keep what matters',
    detail: 'Sign in to save notes and find them again in seconds.',
  },
  {
    path: '/journal',
    name: 'Journal',
    title: 'A private place to write',
    detail: 'Your journal is only for you. Sign in to read or write it.',
  },
  {
    path: '/files',
    name: 'Files',
    title: 'Your papers, in order',
    detail: 'Sign in to make folders like Government or Private and add your files.',
  },
  {
    path: '/expenses',
    name: 'Expenses',
    title: 'See where your money goes',
    detail: 'Sign in to record what you spend and set a monthly budget.',
  },
  {
    path: '/custom-sections',
    name: 'Custom sections',
    title: 'Make your own section',
    detail: 'Sign in to build a list that fits you, such as books, visits or contacts.',
  },
];

export function accountPlace(pathname: string | null): AccountPlace | null {
  const path = !pathname || pathname === '/' ? '/today' : pathname;
  return PLACES.find((place) => path === place.path || path.startsWith(`${place.path}/`)) ?? null;
}
