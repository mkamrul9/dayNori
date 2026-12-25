import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { NoriConversation, type ItemHeaderRecord, type NoriWorkspace } from '@daynori/sync';
import { MobileNavigationBar } from '@daynori/ui-mobile';
import TestRenderer, { act, type ReactTestRenderer } from '../test-render.js';
import { NoriSheet } from './NoriSheet.js';

function setup() {
  const saved: Array<{ command: string | undefined; title: string | null | undefined }> = [];
  const headers = new Map<string, ItemHeaderRecord>();
  const workspace = {
    workspaceId: '11111111-1111-4111-8111-111111111111',
    engine: {
      saveItem: vi.fn(async (header: ItemHeaderRecord, _draft: unknown, command?: string) => {
        saved.push({ command, title: header.title });
        headers.set(header.id, header);
        return {};
      }),
      getItemHeader: async (id: string) => headers.get(id) ?? null,
    },
    expenses: { createExpense: vi.fn(), trashExpense: vi.fn() },
    query: {},
  } as unknown as NoriWorkspace;
  const conversation = new NoriConversation({
    workspace: async () => workspace,
    timezone: () => 'Asia/Dhaka',
    now: () => new Date('2026-12-25T04:00:00.000Z'),
  });
  const onOpenRecord = vi.fn();
  const onClose = vi.fn();
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      React.createElement(NoriSheet, {
        conversation,
        themeMode: 'light',
        timezone: 'Asia/Dhaka',
        onClose,
        onOpenRecord,
      })
    );
  });
  const find = (props: Record<string, unknown>) => renderer.root.findByProps(props);
  return { find, saved, onOpenRecord, onClose };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('Nori on Android', () => {
  it('files a brain dump, opens a record, moves one and undoes one', async () => {
    const { find, saved, onOpenRecord } = setup();
    expect(find({ testID: 'nori-send' }).props.disabled).toBe(true);
    act(() =>
      find({ testID: 'nori-input' }).props.onChangeText('pay rent tomorrow, dentist friday 3pm')
    );
    act(() => find({ testID: 'nori-send' }).props.onPress());
    await settle();
    expect(saved.map((s) => s.command)).toEqual(['createTask', 'createCalendarEvent']);

    act(() => find({ accessibilityLabel: 'Open Pay rent' }).props.onPress());
    expect(onOpenRecord).toHaveBeenCalledWith('task', expect.any(String));

    act(() => find({ testID: 'nori-kind-task' }).props.onPress());
    act(() => find({ testID: 'nori-move-note' }).props.onPress());
    await settle();
    expect(
      saved
        .map((s) => s.command)
        .slice(2)
        .sort()
    ).toEqual(['createNote', 'trashTask']);

    act(() => find({ accessibilityLabel: 'Undo Dentist' }).props.onPress());
    await settle();
    expect(saved.at(-1)?.command).toBe('trashCalendarEvent');
    expect(find({ accessibilityLabel: 'Add again: Dentist' })).toBeDefined();
  });

  it('asks for a missing amount instead of inventing one', async () => {
    const { find } = setup();
    act(() => find({ testID: 'nori-input' }).props.onChangeText('buy milk'));
    act(() => find({ testID: 'nori-send' }).props.onPress());
    await settle();
    act(() => find({ testID: 'nori-kind-task' }).props.onPress());
    act(() => find({ testID: 'nori-move-expense' }).props.onPress());
    await settle();
    expect(find({ testID: 'nori-amount-input' })).toBeDefined();
  });

  it('is one tap away in the bottom bar', () => {
    const onPressNori = vi.fn();
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        React.createElement(MobileNavigationBar, {
          currentTab: 'today',
          onSelectTab: () => undefined,
          onPressNori,
        })
      );
    });
    act(() => renderer.root.findByProps({ testID: 'nav-nori' }).props.onPress());
    expect(onPressNori).toHaveBeenCalledOnce();
  });
});
