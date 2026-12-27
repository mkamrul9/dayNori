import { beforeEach, describe, expect, it } from 'vitest';
import { dismissToast, toast, toastOutcome, toastSaveNow, toastStore } from './toast.js';

const messages = () => toastStore.read().map((item) => item.message);

describe('messages about what just happened', () => {
  beforeEach(() => toastStore.read().forEach((item) => dismissToast(item.id)));

  it('keeps the newest three and refreshes a repeat instead of stacking it', () => {
    ['one', 'two', 'three', 'two', 'four'].forEach((message) => toast(message));
    expect(messages()).toEqual(['three', 'two', 'four']);
    expect(toast('   ')).toBe(0);
  });

  it('tells subscribers, and stops when they leave', () => {
    let calls = 0;
    const leave = toastStore.subscribe(() => calls++);
    dismissToast(toast('hello'));
    leave();
    toast('again');
    expect(calls).toBe(2);
  });

  it('always answers “Save now”', () => {
    (['empty', 'failed', 'saved'] as const).forEach(toastSaveNow);
    expect(toastStore.read().map((item) => item.tone)).toEqual(['info', 'error', 'success']);
  });

  it('shows outcomes, marks failures, and stays quiet about moving around', () => {
    toastOutcome('Navigated to Workspace root');
    toastOutcome('Task "Buy milk" completed.');
    toastOutcome('Renamed folder A to B');
    expect(messages()).toEqual([]);
    toastOutcome('Created task: Buy milk');
    toastOutcome('Failed to restore entry');
    expect(toastStore.read().map((item) => [item.tone, item.spoken])).toEqual([
      ['success', true],
      ['error', true],
    ]);
  });
});
