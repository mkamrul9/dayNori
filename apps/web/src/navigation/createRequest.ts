import { useEffect, useRef } from 'react';

/** Everything the Create window can start, and the page that holds its form. */
export const CREATE_PAGES = {
  task: '/plan',
  routine: '/today',
  note: '/library',
  journal: '/journal',
  file: '/files',
  expense: '/expenses',
  folder: '/files',
} as const;
export type CreateKind = keyof typeof CREATE_PAGES;

const EVENT = 'daynori:create';
/** Long enough for a page to load, short enough that a later visit is not surprised by a form. */
const FRESH_MS = 20_000;
let pending: { kind: CreateKind; at: number } | null = null;

/** Ask for a form. The page that has it opens it now, or as soon as it is on screen. */
export function requestCreate(kind: CreateKind) {
  pending = { kind, at: Date.now() };
  window.dispatchEvent(new Event(EVENT));
}

export function takeCreateRequest(kind: CreateKind): boolean {
  if (pending?.kind !== kind) return false;
  const isFresh = Date.now() - pending.at < FRESH_MS;
  pending = null;
  return isFresh;
}

/** `open` runs once for each request of this kind, even if the page was already open. */
export function useCreateRequest(kind: CreateKind, open: () => void, isReady = true) {
  const latest = useRef(open);
  latest.current = open;
  useEffect(() => {
    if (!isReady) return;
    const answer = () => {
      if (takeCreateRequest(kind)) latest.current();
    };
    answer();
    window.addEventListener(EVENT, answer);
    return () => window.removeEventListener(EVENT, answer);
  }, [kind, isReady]);
}
