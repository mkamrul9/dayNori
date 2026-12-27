import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DaynoriApiClient } from '@daynori/api-client';

const mocks = vi.hoisted(() => ({
  capability: vi.fn(),
  request: vi.fn(),
  register: vi.fn(),
  reconcile: vi.fn(),
  requireReschedule: vi.fn(),
  exact: vi.fn(() => true),
  updateWidget: vi.fn(),
}));
vi.mock('./adapter.js', () => ({
  getNotificationCapabilityAsync: mocks.capability,
  requestNotificationPermissionAsync: mocks.request,
  registerDeviceAsync: mocks.register,
}));
vi.mock('./coordinator.js', () => ({
  defaultScheduleCoordinator: {
    reconcileInstances: mocks.reconcile,
    requireReschedule: mocks.requireReschedule,
  },
}));
vi.mock('../native/deviceFeatures.js', () => ({
  canRingExactly: mocks.exact,
  updateWidget: mocks.updateWidget,
}));
const { ringOnThisPhone, syncPhoneAlarms } = await import('./alarms.js');

const soon = new Date(Date.now() + 3_600_000).toISOString();
const later = new Date(Date.now() + 7_200_000).toISOString();
const client = {
  listReminderInstances: async () => ({
    data: [
      { id: 'b', targetId: 't2', status: 'scheduled', scheduledAt: later, snoozeUntil: null },
      { id: 'a', targetId: 't1', status: 'scheduled', scheduledAt: soon, snoozeUntil: null },
    ],
  }),
  getCalendarFeed: async () => ({ data: { items: [] } }),
} as unknown as DaynoriApiClient;
const titleOf = async (id: string) => (id === 't1' ? 'Meeting' : null);

describe('alarms on this phone', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.exact.mockReturnValue(true);
    mocks.capability.mockResolvedValue({ status: 'granted' });
  });

  it('asks once for permission, then schedules', async () => {
    mocks.capability.mockResolvedValue({ status: 'undetermined' });
    mocks.request.mockResolvedValue({ status: 'granted' });
    await expect(ringOnThisPhone(client, 'w', titleOf)).resolves.toBe('rings');
    expect(mocks.request).toHaveBeenCalledTimes(1);
    expect(mocks.reconcile.mock.calls[0]![2]).toEqual(new Map([['t1', 'Meeting']]));
  });

  it('says so when notifications were refused', async () => {
    mocks.capability.mockResolvedValue({ status: 'denied' });
    await expect(ringOnThisPhone(client, 'w', titleOf)).resolves.toBe('blocked');
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it('warns about late alarms and places them again once exact ones are allowed', async () => {
    mocks.exact.mockReturnValue(false);
    await expect(ringOnThisPhone(client, 'w', titleOf)).resolves.toBe('may_be_late');
    mocks.requireReschedule.mockClear();
    await syncPhoneAlarms(client, 'w', titleOf);
    expect(mocks.requireReschedule).not.toHaveBeenCalled();
    mocks.exact.mockReturnValue(true);
    await syncPhoneAlarms(client, 'w', titleOf);
    expect(mocks.requireReschedule).toHaveBeenCalledTimes(1);
  });

  it('gives the widget the nearest alarm and no titles', async () => {
    await syncPhoneAlarms(client, 'w', titleOf);
    expect(mocks.updateWidget).toHaveBeenCalledWith({
      date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      left: 0,
      nextAlarmAt: Date.parse(soon),
    });
  });
});
