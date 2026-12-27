import type { ReminderInstance } from '@daynori/contracts';
import type { NoriAlarmDelivery } from '@daynori/sync';
import { getWebPushCapabilityStateAsync } from '../notifications/webPushManager';

/** How late an alarm may still ring, e.g. after a laptop wakes from sleep. */
export const LATE_LIMIT_MS = 60 * 60 * 1000;
const WAITING = new Set<ReminderInstance['status']>([
  'scheduled',
  'snoozed',
  'processing',
  'dispatched',
]);

export const ringTime = (instance: ReminderInstance): number =>
  Date.parse(instance.snoozeUntil ?? instance.scheduledAt);

/** A snooze starts a new delivery, so it has to count as a new ring. */
export const ringKey = (instance: ReminderInstance): string =>
  `${instance.id}:${instance.deliveryGeneration}`;

/** Splits alarms into those due now and the moment to look again. */
export function planRings(
  instances: readonly ReminderInstance[],
  now: number,
  hasRung: (key: string) => boolean
): { due: ReminderInstance[]; nextAt: number | null } {
  const due: ReminderInstance[] = [];
  let nextAt: number | null = null;
  for (const instance of instances) {
    if (!WAITING.has(instance.status) || hasRung(ringKey(instance))) continue;
    const at = ringTime(instance);
    if (at > now) nextAt = Math.min(nextAt ?? at, at);
    else if (now - at <= LATE_LIMIT_MS) due.push(instance);
  }
  return { due, nextAt };
}

/** Says honestly what this browser can do for an alarm that was just set. */
export async function browserAlarmDelivery(): Promise<NoriAlarmDelivery> {
  if (typeof Notification === 'undefined') return 'while_open';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission === 'default') return 'needs_permission';
  const registration = await navigator.serviceWorker?.getRegistration();
  if (!registration?.active) return 'while_open';
  return (await getWebPushCapabilityStateAsync()).isSubscribed ? 'rings' : 'while_open';
}
