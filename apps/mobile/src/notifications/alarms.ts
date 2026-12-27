import type { DaynoriApiClient } from '@daynori/api-client';
import type { ReminderInstance } from '@daynori/contracts';
import { getCalendarDateInTimezone } from '@daynori/domain';
import { answerCaptureQuestion, type NoriAlarmDelivery } from '@daynori/sync';
import { canRingExactly, updateWidget } from '../native/deviceFeatures.js';
import {
  getNotificationCapabilityAsync,
  registerDeviceAsync,
  requestNotificationPermissionAsync,
} from './adapter.js';
import { defaultScheduleCoordinator } from './coordinator.js';

let lastExact: boolean | null = null;

/**
 * Copies the account's upcoming reminders into this phone's own alarm schedule, so they ring
 * without a connection and with the app closed. Asks for notification permission the first
 * time, because this only runs after someone asked for an alarm.
 */
export async function ringOnThisPhone(
  apiClient: DaynoriApiClient,
  workspaceId: string,
  titleOf: (id: string) => Promise<string | null>
): Promise<NoriAlarmDelivery> {
  let capability = await getNotificationCapabilityAsync();
  if (capability.status === 'undetermined') {
    capability = await requestNotificationPermissionAsync();
    if (capability.status === 'granted') void registerDeviceAsync(apiClient);
  }
  await syncPhoneAlarms(apiClient, workspaceId, titleOf);
  if (capability.status === 'undetermined') return 'needs_permission';
  if (capability.status !== 'granted') return 'blocked';
  return canRingExactly() ? 'rings' : 'may_be_late';
}

export async function syncPhoneAlarms(
  apiClient: DaynoriApiClient,
  workspaceId: string,
  titleOf: (id: string) => Promise<string | null>
): Promise<void> {
  const { data: instances } = await apiClient.listReminderInstances(workspaceId);
  const titles = new Map<string, string>();
  for (const id of new Set(instances.map((instance) => instance.targetId))) {
    const title = await titleOf(id);
    if (title) titles.set(id, title);
  }
  // Unknown after a restart, and the permission may have changed while the app was closed.
  const exact = canRingExactly();
  if (lastExact !== exact) defaultScheduleCoordinator.requireReschedule();
  lastExact = exact;
  await defaultScheduleCoordinator.reconcileInstances(apiClient, instances, titles);
  await refreshWidget(apiClient, workspaceId, instances);
}

async function refreshWidget(
  apiClient: DaynoriApiClient,
  workspaceId: string,
  instances: readonly ReminderInstance[]
): Promise<void> {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const today = getCalendarDateInTimezone(new Date(), timezone);
  const agenda = await answerCaptureQuestion(
    { type: 'agenda', startDate: today, endDate: today, label: 'today' },
    { port: apiClient, workspaceId, timezone }
  );
  const upcoming = instances
    .filter((instance) => instance.status === 'scheduled' || instance.status === 'snoozed')
    .map((instance) => Date.parse(instance.snoozeUntil ?? instance.scheduledAt))
    .filter((at) => at > Date.now());
  updateWidget({
    date: today,
    left: agenda.items.filter((item) => !item.done).length,
    nextAlarmAt: upcoming.length > 0 ? Math.min(...upcoming) : null,
  });
}
