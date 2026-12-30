'use client';

import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  CAPTURE_KINDS,
  accountTimeZone,
  getCalendarDateInTimezone,
  type CaptureKind,
} from '@daynori/domain';
import {
  NORI_EXAMPLES,
  NORI_KINDS,
  describeAlarm,
  describeAnswerItem,
  describeCaptureItem,
  type CaptureAnswerItem,
  type CaptureAnswerKind,
  type NoriEntry,
} from '@daynori/sync';
import { Icon } from '@daynori/ui-web';
import { useAuth } from '../components/AuthContext';
import { NoriComposer } from './NoriComposer';
import { useNori } from './NoriContext';

function recordHref(kind: CaptureAnswerKind, id: string): string {
  switch (kind) {
    case 'task':
      return `/plan?taskId=${id}`;
    case 'event':
      return '/plan/calendar';
    case 'routine':
      return `/today?routineId=${id}`;
    case 'expense':
    case 'income':
      return '/expenses';
    case 'journal':
      return `/journal?entryId=${id}`;
    case 'file':
      return `/library?fileId=${id}`;
    case 'folder':
      return `/library?folderId=${id}`;
    case 'note':
    case 'knowledge':
      return `/library?noteId=${id}`;
  }
}

function EntryCard({
  entry,
  messageId,
  today,
  onNavigate,
}: {
  entry: NoriEntry;
  messageId: string;
  today: string;
  onNavigate: () => void;
}) {
  const { conversation, enableNotifications } = useNori();
  const [amount, setAmount] = useState('');
  const amountId = useId();
  const { item, status, key } = entry;
  const kind = NORI_KINDS[item.kind];
  const undone = status === 'undone';
  const alarm = status === 'saved' ? describeAlarm(entry, today) : null;

  return (
    <li className="nori-entry" data-kind={item.kind} data-status={status}>
      <span className="nori-entry-icon">
        <Icon name={kind.icon} size={18} />
      </span>
      <div className="nori-entry-body">
        <p className="nori-entry-title">{item.title}</p>
        <p className="nori-entry-meta">
          {status === 'saving'
            ? 'Saving…'
            : undone
              ? 'Moved to Trash'
              : describeCaptureItem(item, today)}
        </p>
        {alarm ? (
          <p className="nori-entry-alarm" data-state={entry.alarm?.status}>
            <Icon name="bell" size={16} />
            {alarm}
          </p>
        ) : null}
        {item.notice && status !== 'undone' ? (
          <p className="nori-entry-meta">{item.notice}</p>
        ) : null}
        {entry.error ? (
          <p className="nori-entry-error" role="alert">
            {entry.error}
          </p>
        ) : null}
        {status === 'needs_amount' ? (
          <form
            className="nori-amount"
            onSubmit={(event) => {
              event.preventDefault();
              void conversation.setAmount(messageId, key, amount);
            }}
          >
            <label htmlFor={amountId}>Amount{item.currency ? ` in ${item.currency}` : ''}</label>
            <input
              id={amountId}
              inputMode="decimal"
              autoComplete="off"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            <button type="submit">Save</button>
          </form>
        ) : null}
        <div className="nori-entry-actions">
          {entry.alarm?.status === 'failed' ? (
            <button type="button" onClick={() => void conversation.refreshAlarms()}>
              Set alarm again
            </button>
          ) : null}
          {entry.alarm?.status === 'set' && entry.alarm.delivery === 'needs_permission' ? (
            <button type="button" onClick={() => void enableNotifications()}>
              Turn on notifications
            </button>
          ) : null}
          {status === 'failed' || undone ? (
            <button type="button" onClick={() => void conversation.retry(messageId, key)}>
              {undone ? 'Add it again' : 'Try again'}
            </button>
          ) : null}
          {status !== 'saving' && !undone ? (
            <span className="nori-kind">
              <select
                aria-label={`Where “${item.title}” is filed`}
                value={item.kind}
                onChange={(event) =>
                  void conversation.changeKind(messageId, key, event.target.value as CaptureKind)
                }
              >
                {CAPTURE_KINDS.map((option) => (
                  <option key={option} value={option}>
                    {NORI_KINDS[option].label}
                  </option>
                ))}
              </select>
              <Icon name="chevron-down" size={14} />
            </span>
          ) : null}
          {status === 'saved' && entry.filed ? (
            <>
              <Link href={recordHref(item.kind, entry.filed.id)} onClick={onNavigate}>
                Open
                <span className="visually-hidden"> {item.title}</span>
              </Link>
              <button type="button" onClick={() => void conversation.undo(messageId, key)}>
                Undo
                <span className="visually-hidden"> {item.title}</span>
              </button>
            </>
          ) : null}
        </div>
      </div>
    </li>
  );
}

function ResultRow({
  item,
  today,
  onNavigate,
}: {
  item: CaptureAnswerItem;
  today: string;
  onNavigate: () => void;
}) {
  const meta = describeAnswerItem(item, today);
  return (
    <li>
      <Link href={recordHref(item.kind, item.id)} onClick={onNavigate} className="nori-result">
        <span className="nori-entry-icon" data-kind={item.kind}>
          <Icon name={NORI_KINDS[item.kind].icon} size={18} label={NORI_KINDS[item.kind].label} />
        </span>
        <span className="nori-entry-body">
          <span className="nori-entry-title">{item.title}</span>
          {meta ? <span className="nori-entry-meta">{meta}</span> : null}
        </span>
      </Link>
    </li>
  );
}

export function NoriMark({ size = 24 }: { size?: number }) {
  return <img src="/brand/daynori-symbol.svg" alt="" width={size} height={size} />;
}

export function NoriChat({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { conversation } = useNori();
  const { preferences } = useAuth();
  const messages = useSyncExternalStore(
    conversation.subscribe,
    conversation.getMessages,
    conversation.getMessages
  );
  const panel = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [draft, setDraft] = useState({ text: '', version: 0 });
  const timezone = accountTimeZone(
    preferences?.timeZone,
    Intl.DateTimeFormat().resolvedOptions().timeZone
  );
  const today = getCalendarDateInTimezone(new Date(), timezone);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.querySelector('textarea')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panel.current) return;
      const stops = Array.from(
        panel.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input, select, textarea'
        )
      );
      const first = stops[0];
      const last = stops.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, [isOpen]);

  const count = messages.length;
  useEffect(() => {
    if (isOpen) log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [isOpen, count, messages]);

  if (!isOpen) return null;

  return (
    <div
      className="nori-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        className="nori-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="nori-chat"
      >
        <header className="nori-header">
          <NoriMark size={28} />
          <h2 id={titleId}>Nori</h2>
          <button type="button" aria-label="Close Nori" onClick={onClose}>
            <Icon name="x" size={20} />
          </button>
        </header>

        <div ref={log} className="nori-log" role="log" aria-live="polite" aria-label="Conversation">
          {count === 0 ? (
            <div className="nori-welcome">
              <p className="nori-welcome-title">What’s on your mind?</p>
              <p>
                Say it all at once. I sort it into tasks, events, routines, expenses, notes and your
                journal, and you can undo anything.
              </p>
              <ul>
                {NORI_EXAMPLES.map((example) => (
                  <li key={example}>
                    <button
                      type="button"
                      onClick={() => setDraft((d) => ({ text: example, version: d.version + 1 }))}
                    >
                      {example}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {messages.map((message) =>
            message.role === 'user' ? (
              <p key={message.id} className="nori-user">
                <span className="visually-hidden">You: </span>
                {message.text}
              </p>
            ) : (
              <div key={message.id} className="nori-reply" aria-busy={message.pending}>
                {message.entries.length ? (
                  <ul className="nori-entries">
                    {message.entries.map((entry) => (
                      <EntryCard
                        key={entry.key}
                        entry={entry}
                        messageId={message.id}
                        today={today}
                        onNavigate={onClose}
                      />
                    ))}
                  </ul>
                ) : null}
                <p className="nori-text">
                  <span className="visually-hidden">Nori: </span>
                  {message.pending ? 'Sorting…' : message.text}
                </p>
                {message.results.length ? (
                  <ul className="nori-entries">
                    {message.results.map((item) => (
                      <ResultRow
                        key={`${item.kind}-${item.id}-${item.date}-${item.time}`}
                        item={item}
                        today={today}
                        onNavigate={onClose}
                      />
                    ))}
                  </ul>
                ) : null}
              </div>
            )
          )}
        </div>

        <div className="nori-foot">
          <NoriComposer
            placeholder="Tell Nori anything"
            draft={draft}
            onSend={(text) => void conversation.send(text)}
          />
          <p>Nori reads this on your device. No AI service sees it.</p>
        </div>
      </div>
    </div>
  );
}
