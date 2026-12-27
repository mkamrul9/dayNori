export type SkyHour = 'morning' | 'day' | 'evening' | 'night';

/** The hour in the person's own time zone decides the greeting and the sky behind it. */
export function skyFor(hour: number): { hour: SkyHour; greeting: string } {
  if (hour >= 5 && hour < 11) return { hour: 'morning', greeting: 'Good morning' };
  if (hour >= 11 && hour < 17) return { hour: 'day', greeting: 'Good afternoon' };
  if (hour >= 17 && hour < 21) return { hour: 'evening', greeting: 'Good evening' };
  return { hour: 'night', greeting: hour < 5 ? 'Still up?' : 'Good night' };
}
