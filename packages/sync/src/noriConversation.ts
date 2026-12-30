/**
 * The Nori conversation, without any interface. Web and Android render the same state, so a
 * message is filed, undone, and explained identically on both.
 *
 * Messages live only in memory. The saved records are the durable result; keeping a second
 * copy of what someone typed, which may include journal text, would only add exposure.
 */

import {
  CAPTURE_MAX_CHARS,
  changeCaptureKind,
  interpretCapture,
  type CaptureInterpretation,
  type CaptureItem,
  type CaptureKind,
  type CaptureSmallTalk,
  generateUuid,
  isMoneyKind,
} from '@daynori/domain';
import {
  answerCaptureQuestion,
  type CaptureAnswerItem,
  type CaptureQueryPort,
} from './captureAnswers.js';
import {
  fileCaptureItem,
  setCaptureAlarm,
  undoCaptureItem,
  type CaptureFilingContext,
  type CaptureReminderPort,
  type FiledCapture,
} from './smartCapture.js';

export type NoriEntryStatus = 'saving' | 'saved' | 'needs_amount' | 'failed' | 'undone';

/** Tracked apart from the item: a saved meeting whose alarm failed must never look safe. */
export type NoriAlarmStatus = 'setting' | 'set' | 'failed';

/** Whether a set alarm can actually be heard on this device. */
export type NoriAlarmDelivery =
  'rings' | 'may_be_late' | 'while_open' | 'needs_permission' | 'blocked';

export interface NoriAlarmState {
  status: NoriAlarmStatus;
  ruleId: string;
  delivery: NoriAlarmDelivery;
}

export interface NoriEntry {
  key: string;
  item: CaptureItem;
  status: NoriEntryStatus;
  filed: FiledCapture | null;
  error: string | null;
  /** Null when no alarm was asked for. */
  alarm: NoriAlarmState | null;
}

export type NoriMessage =
  | { id: string; role: 'user'; text: string }
  | {
      id: string;
      role: 'nori';
      text: string;
      pending: boolean;
      entries: NoriEntry[];
      results: CaptureAnswerItem[];
    };

export interface NoriWorkspace extends Omit<CaptureFilingContext, 'now' | 'timezone'> {
  query: CaptureQueryPort;
  reminders: CaptureReminderPort;
  /** Prepares this device to ring straight away, and says whether it can. */
  onAlarmsChanged?: () => Promise<NoriAlarmDelivery>;
  /** Sends pending changes so an answer includes what was just saved. */
  flush?: () => Promise<void>;
}

export interface NoriConversationOptions {
  /** Called per action, so a sign-out or workspace change is always respected. */
  workspace: () => Promise<NoriWorkspace>;
  timezone: () => string;
  now?: () => Date;
  /**
   * Optional language-model reader. Returning null, or failing, falls back to the on-device
   * reader, so a message is never lost because a remote service was unavailable.
   */
  interpretRemotely?: (text: string) => Promise<CaptureInterpretation | null>;
  /** Raised after records change, so open screens can refresh. */
  onChange?: () => void;
}

const PLACE: Record<CaptureKind, [string, string]> = {
  task: ['task', 'tasks'],
  event: ['event', 'events'],
  routine: ['routine', 'routines'],
  expense: ['expense', 'expenses'],
  income: ['income entry', 'income entries'],
  note: ['note', 'notes'],
  journal: ['journal entry', 'journal entries'],
};

const SMALL_TALK: Record<CaptureSmallTalk, string> = {
  greeting: 'Hi! Tell me what’s on your mind and I’ll put it in the right place.',
  thanks: 'You’re welcome!',
  help: 'Say things like “Call mom tomorrow at 5 pm”, “Spent 250 on lunch”, “Walk every day at 7 am” or “Note: the gate code is 4411”. Add “alarm at 9:30 am” to be reminded, or ask “What’s on today?”',
};

function readableError(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'That could not be saved.';
}

/** The expense module can be closed by the server's release gate; that is not a bad entry. */
function isForbidden(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'statusCode' in error
    ? error.statusCode === 403
    : false;
}

function summarize(entries: NoriEntry[]): string {
  const saved = entries.filter((entry) => entry.status === 'saved');
  const waiting = entries.filter((entry) => entry.status === 'needs_amount').length;
  const failed = entries.filter((entry) => entry.status === 'failed').length;
  const counts = new Map<CaptureKind, number>();
  for (const entry of saved) counts.set(entry.item.kind, (counts.get(entry.item.kind) ?? 0) + 1);
  const parts = [...counts].map(([kind, n]) => `${n} ${PLACE[kind][n === 1 ? 0 : 1]}`);
  const sentences: string[] = [];
  if (parts.length > 0) {
    const last = parts.pop() as string;
    sentences.push(`Saved ${parts.length > 0 ? `${parts.join(', ')} and ${last}` : last}.`);
  }
  const heard = (entry: NoriEntry) =>
    entry.alarm?.status === 'set' &&
    entry.alarm.delivery !== 'needs_permission' &&
    entry.alarm.delivery !== 'blocked';
  const alarms = saved.filter(heard).length;
  const muted = saved.filter((entry) => entry.alarm?.status === 'set' && !heard(entry)).length;
  const silent = saved.filter((entry) => entry.alarm?.status === 'failed').length;
  if (alarms > 0) sentences.push(alarms === 1 ? 'The alarm is set.' : `${alarms} alarms are set.`);
  if (muted > 0)
    sentences.push('Notifications are off, so it can’t reach you while Daynori is closed.');
  if (silent > 0)
    sentences.push(`${silent === 1 ? 'An alarm is' : `${silent} alarms are`} not set yet.`);
  if (waiting > 0) sentences.push('How much was it?');
  if (failed > 0)
    sentences.push(failed === 1 ? 'One item was not saved.' : `${failed} items were not saved.`);
  if (sentences.length === 0) return 'Undone. It is in Trash if you need it back.';
  return sentences.join(' ');
}

export class NoriConversation {
  private messages: readonly NoriMessage[] = [];
  private readonly listeners = new Set<() => void>();
  private nextId = 0;
  private generation = 0;

  constructor(private readonly options: NoriConversationOptions) {}

  getMessages = (): readonly NoriMessage[] => this.messages;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Forgets the conversation. Work already in flight can no longer write into it. */
  reset(): void {
    this.generation += 1;
    this.publish([]);
  }

  async send(rawText: string): Promise<void> {
    const text = rawText.trim();
    if (!text) return;
    const generation = this.generation;
    const replyId = this.id();
    this.publish([
      ...this.messages,
      { id: this.id(), role: 'user', text },
      { id: replyId, role: 'nori', text: '', pending: true, entries: [], results: [] },
    ]);

    if (text.length > CAPTURE_MAX_CHARS) {
      this.patchReply(replyId, {
        pending: false,
        text: `That is longer than ${CAPTURE_MAX_CHARS} characters, so nothing was saved. Send it in smaller parts.`,
      });
      return;
    }
    const interpretation = await this.interpret(text);
    if (generation !== this.generation) return;

    if (interpretation.intent === 'empty') {
      this.patchReply(replyId, { pending: false, text: 'Tell me anything and I will file it.' });
      return;
    }
    if (interpretation.intent === 'small_talk') {
      this.patchReply(replyId, { pending: false, text: SMALL_TALK[interpretation.topic] });
      return;
    }
    if (interpretation.intent === 'question') {
      try {
        const workspace = await this.options.workspace();
        await workspace.flush?.().catch(() => undefined);
        const answer = await answerCaptureQuestion(interpretation.question, {
          port: workspace.query,
          workspaceId: workspace.workspaceId,
          timezone: this.options.timezone(),
        });
        if (generation !== this.generation) return;
        this.patchReply(replyId, { pending: false, text: answer.text, results: answer.items });
      } catch {
        if (generation !== this.generation) return;
        this.patchReply(replyId, {
          pending: false,
          text: 'I need a connection to look that up. Anything you tell me to save still works.',
        });
      }
      return;
    }

    const entries: NoriEntry[] = interpretation.items.map((item) => ({
      key: this.id(),
      item,
      status: isMoneyKind(item.kind) && !item.amount ? 'needs_amount' : 'saving',
      filed: null,
      error: null,
      alarm: null,
    }));
    this.patchReply(replyId, { entries });
    // One at a time: each save is its own local transaction, and order stays as written.
    for (const entry of entries) {
      if (entry.status === 'saving')
        await this.fileEntry(replyId, entry.key, entry.item, generation);
      if (generation !== this.generation) return;
    }
    this.finishReply(replyId, interpretation.truncated);
    this.options.onChange?.();
  }

  async undo(messageId: string, key: string): Promise<void> {
    const entry = this.entry(messageId, key);
    if (!entry?.filed || entry.status !== 'saved') return;
    const generation = this.generation;
    this.patchEntry(messageId, key, { status: 'saving', error: null });
    try {
      await undoCaptureItem(entry.filed, await this.context());
      if (generation !== this.generation) return;
      this.patchEntry(messageId, key, { status: 'undone', alarm: null });
      await this.alarmsChanged();
      if (generation !== this.generation) return;
    } catch (error) {
      if (generation !== this.generation) return;
      // Still saved: the record was not removed.
      this.patchEntry(messageId, key, { status: 'saved', error: readableError(error) });
    }
    this.finishReply(messageId);
    this.options.onChange?.();
  }

  /** Moves an entry elsewhere. The new record is saved first, so a failure cannot lose it. */
  async changeKind(messageId: string, key: string, kind: CaptureKind): Promise<void> {
    const entry = this.entry(messageId, key);
    if (!entry || entry.status === 'saving' || entry.item.kind === kind) return;
    const generation = this.generation;
    const previous = entry.status === 'saved' ? entry.filed : null;
    const item = changeCaptureKind(entry.item, kind, {
      now: this.now(),
      timezone: this.options.timezone(),
    });
    if (isMoneyKind(kind) && !item.amount) {
      if (previous) await this.undo(messageId, key);
      if (generation !== this.generation) return;
      if (this.entry(messageId, key)?.status === 'saved') return;
      this.patchEntry(messageId, key, { item, status: 'needs_amount', filed: null, error: null });
      this.finishReply(messageId);
      return;
    }
    this.patchEntry(messageId, key, { status: 'saving', error: null });
    try {
      const context = await this.context();
      const filed = await fileCaptureItem(item, context);
      if (generation !== this.generation) return;
      let error: string | null = null;
      if (previous) {
        try {
          await undoCaptureItem(previous, context);
        } catch {
          error = `The earlier ${PLACE[entry.item.kind][0]} could not be removed.`;
        }
      }
      this.patchEntry(messageId, key, { item, filed, status: 'saved', error, alarm: null });
      await this.ring(messageId, key, generation);
      if (generation !== this.generation) return;
    } catch (error) {
      if (generation !== this.generation) return;
      this.patchEntry(messageId, key, { status: entry.status, error: readableError(error) });
    }
    this.finishReply(messageId);
    this.options.onChange?.();
  }

  async setAmount(messageId: string, key: string, amount: string): Promise<void> {
    const entry = this.entry(messageId, key);
    if (!entry || entry.status !== 'needs_amount') return;
    const value = amount.replace(/[,\s]/g, '');
    if (!/^\d+(\.\d+)?$/.test(value) || Number(value) <= 0) {
      this.patchEntry(messageId, key, { error: 'Enter a number, like 250 or 12.50.' });
      return;
    }
    await this.save(messageId, key, { ...entry.item, amount: value, notice: null });
  }

  async retry(messageId: string, key: string): Promise<void> {
    const entry = this.entry(messageId, key);
    if (!entry || (entry.status !== 'failed' && entry.status !== 'undone')) return;
    await this.save(messageId, key, entry.item);
  }

  private async save(messageId: string, key: string, item: CaptureItem): Promise<void> {
    const generation = this.generation;
    this.patchEntry(messageId, key, { item, status: 'saving', error: null });
    await this.fileEntry(messageId, key, item, generation);
    if (generation !== this.generation) return;
    this.finishReply(messageId);
    this.options.onChange?.();
  }

  /** Tries again after the connection returns or notifications are turned on. */
  async refreshAlarms(): Promise<void> {
    const generation = this.generation;
    for (const message of this.messages) {
      if (message.role !== 'nori') continue;
      let changed = false;
      for (const entry of message.entries) {
        if (!entry.alarm || entry.alarm.status === 'setting') continue;
        if (entry.alarm.status === 'set' && entry.alarm.delivery === 'rings') continue;
        await this.ring(message.id, entry.key, generation);
        if (generation !== this.generation) return;
        changed = true;
      }
      if (changed) this.finishReply(message.id);
    }
  }

  private async ring(messageId: string, key: string, generation: number): Promise<void> {
    const entry = this.entry(messageId, key);
    if (!entry?.item.alarm || !entry.filed || entry.status !== 'saved') return;
    const ruleId = entry.alarm?.ruleId ?? generateUuid();
    this.patchEntry(messageId, key, { alarm: { status: 'setting', ruleId, delivery: 'rings' } });
    let status: NoriAlarmStatus = 'set';
    let delivery: NoriAlarmDelivery = 'rings';
    try {
      const workspace = await this.options.workspace();
      await workspace.flush?.();
      await setCaptureAlarm(entry.item, entry.filed, ruleId, {
        reminders: workspace.reminders,
        workspaceId: workspace.workspaceId,
        timezone: this.options.timezone(),
      });
      delivery = (await workspace.onAlarmsChanged?.()) ?? 'rings';
    } catch {
      status = 'failed';
    }
    if (generation !== this.generation) return;
    this.patchEntry(messageId, key, { alarm: { status, ruleId, delivery } });
  }

  /** Removing an item also removes its alarm; a phone must drop its copy now, not later. */
  private async alarmsChanged(): Promise<void> {
    try {
      const workspace = await this.options.workspace();
      if (!workspace.onAlarmsChanged) return;
      await workspace.flush?.();
      await workspace.onAlarmsChanged();
    } catch {
      // The phone compares its alarms with the account again when the app is next opened.
    }
  }

  private async fileEntry(messageId: string, key: string, item: CaptureItem, generation: number) {
    try {
      const filed = await fileCaptureItem(item, await this.context());
      if (generation !== this.generation) return;
      this.patchEntry(messageId, key, { status: 'saved', filed, error: null, alarm: null });
      await this.ring(messageId, key, generation);
    } catch (error) {
      if (generation !== this.generation) return;
      this.patchEntry(messageId, key, {
        status: 'failed',
        filed: null,
        error:
          isMoneyKind(item.kind) && isForbidden(error)
            ? 'Expenses are turned off here. Change it to Note to keep it.'
            : readableError(error),
      });
    }
  }

  private async interpret(text: string): Promise<CaptureInterpretation> {
    const local = interpretCapture(text, { now: this.now(), timezone: this.options.timezone() });
    // Questions are answered from the member's own records, so they never leave for a model.
    if (local.intent !== 'file' || !this.options.interpretRemotely) return local;
    try {
      return (await this.options.interpretRemotely(text)) ?? local;
    } catch {
      return local;
    }
  }

  private async context(): Promise<CaptureFilingContext> {
    const { engine, expenses, workspaceId } = await this.options.workspace();
    return { engine, expenses, workspaceId, timezone: this.options.timezone(), now: this.now() };
  }

  private now(): Date {
    return this.options.now?.() ?? new Date();
  }

  private id(): string {
    this.nextId += 1;
    return `nori-${this.nextId}`;
  }

  private entry(messageId: string, key: string): NoriEntry | undefined {
    const message = this.messages.find((m) => m.id === messageId);
    return message?.role === 'nori' ? message.entries.find((e) => e.key === key) : undefined;
  }

  private publish(messages: readonly NoriMessage[]): void {
    this.messages = messages;
    for (const listener of this.listeners) listener();
  }

  private patchReply(id: string, patch: Partial<Extract<NoriMessage, { role: 'nori' }>>): void {
    this.publish(
      this.messages.map((m) => (m.id === id && m.role === 'nori' ? { ...m, ...patch } : m))
    );
  }

  private patchEntry(messageId: string, key: string, patch: Partial<NoriEntry>): void {
    this.publish(
      this.messages.map((m) =>
        m.id === messageId && m.role === 'nori'
          ? { ...m, entries: m.entries.map((e) => (e.key === key ? { ...e, ...patch } : e)) }
          : m
      )
    );
  }

  private finishReply(id: string, truncated = false): void {
    const message = this.messages.find((m) => m.id === id);
    if (message?.role !== 'nori') return;
    this.patchReply(id, {
      pending: false,
      text:
        summarize(message.entries) +
        (truncated ? ' That was a long message, so the last part is kept together as a note.' : ''),
    });
  }
}
