import { beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import type { NoriConversation } from '@daynori/sync';
import TestRenderer, { act, type ReactTestRenderer } from '../test-render.js';

const device = vi.hoisted(() => ({
  isSpeechAvailable: vi.fn(() => true),
  listen: vi.fn<() => Promise<string | null>>(),
  openExactAlarmSettings: vi.fn(),
}));
vi.mock('../native/deviceFeatures.js', () => device);
const { NoriSheet } = await import('./NoriSheet.js');

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

function setup(props: { startListening?: boolean } = {}) {
  const messages: never[] = [];
  const send = vi.fn(async () => undefined);
  const conversation = {
    send,
    subscribe: () => () => undefined,
    getMessages: () => messages,
  } as unknown as NoriConversation;
  const onListeningStarted = vi.fn();
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      React.createElement(NoriSheet, {
        conversation,
        themeMode: 'light',
        timezone: 'Asia/Dhaka',
        onClose: vi.fn(),
        onOpenRecord: vi.fn(),
        onListeningStarted,
        ...props,
      })
    );
  });
  const all = (testID: string) => renderer.root.findAllByProps({ testID });
  return { all, send, onListeningStarted };
}

describe('talking to Nori on Android', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    device.isSpeechAvailable.mockReturnValue(true);
  });

  it('files what was said', async () => {
    device.listen.mockResolvedValue('meeting tomorrow at 10 alarm at 9:30');
    const t = setup();
    act(() => t.all('nori-speak')[0]!.props.onPress());
    await settle();
    expect(t.send).toHaveBeenCalledExactlyOnceWith('meeting tomorrow at 10 alarm at 9:30');
  });

  it('files nothing when the speech screen is closed', async () => {
    device.listen.mockResolvedValue(null);
    const t = setup();
    act(() => t.all('nori-speak')[0]!.props.onPress());
    await settle();
    expect(t.send).not.toHaveBeenCalled();
  });

  it('starts listening once when the widget microphone opened it', async () => {
    device.listen.mockResolvedValue('buy milk');
    const t = setup({ startListening: true });
    await settle();
    expect(t.onListeningStarted).toHaveBeenCalledTimes(1);
    expect(t.send).toHaveBeenCalledExactlyOnceWith('buy milk');
  });

  it('offers typing only where the phone cannot listen', () => {
    device.isSpeechAvailable.mockReturnValue(false);
    const t = setup();
    expect(t.all('nori-speak')).toHaveLength(0);
    expect(t.all('nori-send').length).toBeGreaterThan(0);
  });
});
