import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isSpeechSupported, startListening } from './speech';

class FakeRecognizer {
  static last: FakeRecognizer;
  lang = '';
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn(() => this.onend?.());
  constructor() {
    FakeRecognizer.last = this;
  }
  hear(...parts: string[]) {
    this.onresult?.({ results: parts.map((transcript) => [{ transcript }]) });
  }
}

const handlers = () => ({ onHearing: vi.fn(), onDone: vi.fn() });

describe('speech input', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { webkitSpeechRecognition: FakeRecognizer });
    vi.stubGlobal('navigator', { language: 'en-GB' });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows words as they arrive and reports the sentence once', () => {
    const h = handlers();
    startListening(h);
    expect(FakeRecognizer.last.lang).toBe('en-GB');
    FakeRecognizer.last.hear('meeting ');
    FakeRecognizer.last.hear('meeting ', 'tomorrow at 10');
    FakeRecognizer.last.onend?.();
    expect(h.onHearing).toHaveBeenLastCalledWith('meeting tomorrow at 10');
    expect(h.onDone).toHaveBeenCalledExactlyOnceWith('meeting tomorrow at 10', null);
  });

  it('files nothing when cancelled', () => {
    const h = handlers();
    const session = startListening(h);
    FakeRecognizer.last.hear('never mind');
    session!.cancel();
    expect(h.onDone).not.toHaveBeenCalled();
  });

  it('explains a refused microphone in plain words', () => {
    const h = handlers();
    startListening(h);
    FakeRecognizer.last.onerror?.({ error: 'not-allowed' });
    FakeRecognizer.last.onend?.();
    expect(h.onDone).toHaveBeenCalledWith('', expect.stringContaining('Allow the microphone'));
  });

  it('is left out where the browser has no speech input', () => {
    vi.stubGlobal('window', {});
    expect(isSpeechSupported()).toBe(false);
    expect(startListening(handlers())).toBeNull();
  });
});
