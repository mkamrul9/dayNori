import { describe, expect, it } from 'vitest';
import type { ReminderInstance } from '@daynori/contracts';
import { planRings, ringKey } from './alarms';

const at = (iso: string) => Date.parse(iso);
const alarm = (over: Partial<ReminderInstance> = {}): ReminderInstance => ({
  id: '22222222-2222-4222-8222-222222222222',
  workspaceId: '11111111-1111-4111-8111-111111111111',
  ruleId: '33333333-3333-4333-8333-333333333333',
  ruleRevision: 1,
  deliveryGeneration: 1,
  occurrenceKey: 'k',
  targetType: 'calendar_event',
  targetId: '44444444-4444-4444-8444-444444444444',
  scheduledAt: '2026-12-26T03:30:00.000Z',
  originalScheduledAt: '2026-12-26T03:30:00.000Z',
  status: 'scheduled',
  snoozeUntil: null,
  invalidatedReason: null,
  invalidationTime: null,
  createdAt: '2026-12-25T04:00:00.000Z',
  updatedAt: '2026-12-25T04:00:00.000Z',
  ...over,
});
const never = () => false;

describe('planRings', () => {
  it('waits until the exact time, then rings', () => {
    const list = [alarm()];
    expect(planRings(list, at('2026-12-26T03:29:59Z'), never)).toEqual({
      due: [],
      nextAt: at('2026-12-26T03:30:00Z'),
    });
    expect(planRings(list, at('2026-12-26T03:30:00Z'), never).due).toEqual(list);
  });

  it('rings once, and again only after a snooze', () => {
    const first = alarm();
    const rung = (key: string) => key === ringKey(first);
    expect(planRings([first], at('2026-12-26T03:31:00Z'), rung).due).toEqual([]);
    const snoozed = alarm({
      status: 'snoozed',
      deliveryGeneration: 2,
      snoozeUntil: '2026-12-26T03:40:00.000Z',
    });
    expect(planRings([snoozed], at('2026-12-26T03:35:00Z'), rung).nextAt).toBe(
      at('2026-12-26T03:40:00Z')
    );
    expect(planRings([snoozed], at('2026-12-26T03:40:00Z'), rung).due).toEqual([snoozed]);
  });

  it('stays quiet for removed alarms and ones missed long ago', () => {
    const now = at('2026-12-26T05:00:00Z');
    expect(planRings([alarm()], now, never).due).toEqual([]);
    expect(
      planRings([alarm({ status: 'invalidated' })], at('2026-12-26T03:30:00Z'), never)
    ).toEqual({ due: [], nextAt: null });
  });
});
