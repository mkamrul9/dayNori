/** One place for "what just happened" messages, callable from any handler or hook. */
export type ToastTone = 'success' | 'error' | 'info';

export interface ToastOptions {
  tone?: ToastTone;
  action?: { label: string; run: () => void };
  /** Set when the page already speaks this message, so a screen reader hears it once. */
  spoken?: boolean;
}

export interface Toast extends ToastOptions {
  id: number;
  message: string;
  tone: ToastTone;
}

const MAX_SHOWN = 3;
let shown: readonly Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function publish(next: readonly Toast[]) {
  shown = next;
  listeners.forEach((listener) => listener());
}

export function toast(message: string, options: ToastOptions = {}): number {
  const text = message.trim();
  if (!text) return 0;
  const item: Toast = { ...options, id: nextId++, message: text, tone: options.tone ?? 'success' };
  // The same message twice in a row refreshes the first one instead of stacking.
  publish([...shown.filter((other) => other.message !== text), item].slice(-MAX_SHOWN));
  return item.id;
}

export const dismissToast = (id: number) => publish(shown.filter((item) => item.id !== id));

export const toastStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  read: () => shown,
};

/** Moving around, or a change the page already confirms with its own Undo bar. */
const QUIET =
  /^(Navigated|Opened|Showing|View |Default folder|Jumped|Filters|Network|Toggled|Task ".*" completed|Journal reflection for |Moved (task|folder|shortcut)|Renamed folder|(Una|A)rchived folder|(Completed|Skipped|Reopened) )/;

const FAILED = /\b(fail(ed)?|could ?n[o’']t|cannot|unavailable|error)\b/i;

/** Shows the outcome of an action that a page has just announced to screen readers. */
export function toastOutcome(message: string) {
  if (!message || QUIET.test(message)) return;
  toast(message, { tone: FAILED.test(message) ? 'error' : 'success', spoken: true });
}

/** Answers “Save now” in the note and journal editors. */
export function toastSaveNow(result: 'saved' | 'failed' | 'empty') {
  if (result === 'saved') toast('Saved');
  else if (result === 'empty') toast('Write something first', { tone: 'info' });
  else toast('That couldn’t be saved. Your writing is still here.', { tone: 'error' });
}
