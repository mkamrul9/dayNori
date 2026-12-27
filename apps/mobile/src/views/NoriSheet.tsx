import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radii, spacing, touchTargets, type ThemeMode } from '@daynori/design-tokens';
import {
  CAPTURE_KINDS,
  CAPTURE_MAX_CHARS,
  getCalendarDateInTimezone,
  type CaptureKind,
} from '@daynori/domain';
import {
  NORI_EXAMPLES,
  NORI_KINDS,
  describeAlarm,
  describeAnswerItem,
  describeCaptureItem,
  type CaptureAnswerKind,
  type NoriConversation,
  type NoriEntry,
} from '@daynori/sync';
import { Icon, subscribeAndroidKeyboardInsets } from '@daynori/ui-mobile';
import { isSpeechAvailable, listen, openExactAlarmSettings } from '../native/deviceFeatures.js';

export interface NoriSheetProps {
  /** Set when the home-screen widget's microphone opened the chat. */
  startListening?: boolean;
  onListeningStarted?: () => void;
  conversation: NoriConversation;
  themeMode: ThemeMode;
  timezone: string;
  onClose: () => void;
  onOpenRecord: (kind: CaptureAnswerKind, id: string) => void;
}

type Palette = (typeof colors)[ThemeMode];

function TextAction({
  label,
  hint,
  palette,
  onPress,
}: {
  label: string;
  hint: string;
  palette: Palette;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint}
      onPress={onPress}
      style={styles.textAction}
    >
      <Text style={[styles.textActionLabel, { color: palette.action.primary }]}>{label}</Text>
    </Pressable>
  );
}

function EntryRow({
  entry,
  messageId,
  conversation,
  palette,
  today,
  onOpenRecord,
}: {
  entry: NoriEntry;
  messageId: string;
  conversation: NoriConversation;
  palette: Palette;
  today: string;
  onOpenRecord: NoriSheetProps['onOpenRecord'];
}) {
  const [amount, setAmount] = useState('');
  const [isChoosing, setIsChoosing] = useState(false);
  const { item, status, key, filed } = entry;
  const undone = status === 'undone';
  const isSettled = status !== 'saving' && !undone;
  const alarm = status === 'saved' ? describeAlarm(entry, today) : null;

  return (
    <View style={styles.entry} testID={`nori-entry-${item.kind}`}>
      <View style={[styles.entryIcon, { backgroundColor: palette.action.subtle }]}>
        <Icon name={NORI_KINDS[item.kind].icon} size={20} color={palette.action.primary} />
      </View>
      <View style={styles.entryBody}>
        <Text
          style={[
            styles.entryTitle,
            { color: undone ? palette.text.secondary : palette.text.primary },
            undone ? styles.undone : null,
          ]}
        >
          {item.title}
        </Text>
        <Text style={[styles.meta, { color: palette.text.secondary }]}>
          {status === 'saving'
            ? 'Saving…'
            : undone
              ? 'Moved to Trash'
              : describeCaptureItem(item, today)}
        </Text>
        {alarm ? (
          <View style={styles.alarm} testID="nori-alarm">
            <Icon name="bell" size={16} color={palette.action.primary} />
            <Text
              style={[
                styles.meta,
                styles.alarmText,
                {
                  color:
                    entry.alarm?.status === 'failed' ? palette.status.danger : palette.text.primary,
                },
              ]}
            >
              {alarm}
            </Text>
          </View>
        ) : null}
        {item.notice && !undone ? (
          <Text style={[styles.meta, { color: palette.text.secondary }]}>{item.notice}</Text>
        ) : null}
        {entry.error ? (
          <Text accessibilityRole="alert" style={[styles.meta, { color: palette.status.danger }]}>
            {entry.error}
          </Text>
        ) : null}

        {status === 'needs_amount' ? (
          <View style={styles.amountRow}>
            <TextInput
              accessibilityLabel={`Amount for ${item.title}`}
              testID="nori-amount-input"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              placeholder={item.currency ? `Amount in ${item.currency}` : 'Amount'}
              placeholderTextColor={palette.text.muted}
              style={[
                styles.amountInput,
                { borderColor: palette.border.strong, color: palette.text.primary },
              ]}
            />
            <TextAction
              label="Save"
              hint={`Save amount for ${item.title}`}
              palette={palette}
              onPress={() => void conversation.setAmount(messageId, key, amount)}
            />
          </View>
        ) : null}

        <View style={styles.actions}>
          {entry.alarm?.status === 'failed' ? (
            <TextAction
              label="Set alarm again"
              hint={`Set the alarm for ${item.title} again`}
              palette={palette}
              onPress={() => void conversation.refreshAlarms()}
            />
          ) : null}
          {entry.alarm?.status === 'set' &&
          (entry.alarm.delivery === 'blocked' || entry.alarm.delivery === 'needs_permission') ? (
            <TextAction
              label="Open settings"
              hint="Open phone settings to allow notifications"
              palette={palette}
              onPress={() => void Linking.openSettings()}
            />
          ) : null}
          {entry.alarm?.status === 'set' && entry.alarm.delivery === 'may_be_late' ? (
            <TextAction
              label="Ring on time"
              hint="Open phone settings to allow exact alarms"
              palette={palette}
              onPress={() => void openExactAlarmSettings()}
            />
          ) : null}
          {status === 'failed' || undone ? (
            <TextAction
              label={undone ? 'Add it again' : 'Try again'}
              hint={`${undone ? 'Add again' : 'Try again'}: ${item.title}`}
              palette={palette}
              onPress={() => void conversation.retry(messageId, key)}
            />
          ) : null}
          {isSettled ? (
            <Pressable
              testID={`nori-kind-${item.kind}`}
              accessibilityRole="button"
              accessibilityLabel={`${item.title} is filed as ${NORI_KINDS[item.kind].label}. Change`}
              accessibilityState={{ expanded: isChoosing }}
              onPress={() => setIsChoosing((open) => !open)}
              style={[styles.textAction, styles.kindAction]}
            >
              <Text style={[styles.textActionLabel, { color: palette.action.primary }]}>
                {NORI_KINDS[item.kind].label}
              </Text>
              <Icon
                name={isChoosing ? 'chevron-up' : 'chevron-down'}
                size={14}
                color={palette.action.primary}
              />
            </Pressable>
          ) : null}
          {status === 'saved' && filed ? (
            <>
              <TextAction
                label="Open"
                hint={`Open ${item.title}`}
                palette={palette}
                onPress={() => onOpenRecord(item.kind, filed.id)}
              />
              <TextAction
                label="Undo"
                hint={`Undo ${item.title}`}
                palette={palette}
                onPress={() => void conversation.undo(messageId, key)}
              />
            </>
          ) : null}
        </View>

        {isChoosing && isSettled ? (
          <View style={styles.kinds}>
            {CAPTURE_KINDS.filter((kind: CaptureKind) => kind !== item.kind).map(
              (kind: CaptureKind) => (
                <Pressable
                  key={kind}
                  testID={`nori-move-${kind}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Move ${item.title} to ${NORI_KINDS[kind].label}`}
                  onPress={() => {
                    setIsChoosing(false);
                    void conversation.changeKind(messageId, key, kind);
                  }}
                  style={[styles.kindChip, { backgroundColor: palette.action.subtle }]}
                >
                  <Text style={{ color: palette.action.subtleText, fontWeight: '600' }}>
                    {NORI_KINDS[kind].label}
                  </Text>
                </Pressable>
              )
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The Android face of the shared Nori conversation. */
export function NoriSheet({
  conversation,
  themeMode,
  timezone,
  onClose,
  onOpenRecord,
  startListening = false,
  onListeningStarted,
}: NoriSheetProps) {
  const palette = colors[themeMode];
  const messages = useSyncExternalStore(
    conversation.subscribe,
    conversation.getMessages,
    conversation.getMessages
  );
  const [draft, setDraft] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const log = useRef<ScrollView>(null);
  const today = getCalendarDateInTimezone(new Date(), timezone);
  const canSend = draft.trim().length > 0;

  useEffect(() => subscribeAndroidKeyboardInsets((s) => setKeyboardHeight(s.keyboardHeight)), []);

  const [canSpeak] = useState(isSpeechAvailable);
  const [speechError, setSpeechError] = useState<string | null>(null);

  // What was said is filed at once; every entry can be undone or moved.
  const speak = async () => {
    setSpeechError(null);
    try {
      const heard = await listen();
      if (heard) void conversation.send(heard);
    } catch {
      setSpeechError('Speech did not start. You can type instead.');
    }
  };

  useEffect(() => {
    if (!startListening) return;
    onListeningStarted?.();
    if (canSpeak) void speak();
    // Runs once per tap: the owner clears `startListening` straight away.
  }, [startListening]);

  const send = () => {
    if (!canSend) return;
    void conversation.send(draft);
    setDraft('');
  };

  const listStyle = [
    styles.list,
    { backgroundColor: palette.surface, borderColor: palette.border.subtle },
  ];

  return (
    <View
      testID="nori-sheet"
      accessibilityViewIsModal
      style={[styles.sheet, { backgroundColor: palette.background, paddingBottom: keyboardHeight }]}
    >
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.heading, { color: palette.text.primary }]}>
          Nori
        </Text>
        <Pressable
          testID="nori-close"
          accessibilityRole="button"
          accessibilityLabel="Close Nori"
          onPress={onClose}
          style={styles.iconButton}
        >
          <Icon name="x" size={22} color={palette.text.primary} />
        </Pressable>
      </View>

      <ScrollView
        ref={log}
        style={styles.log}
        contentContainerStyle={styles.logContent}
        keyboardShouldPersistTaps="handled"
        accessibilityLiveRegion="polite"
        onContentSizeChange={() => log.current?.scrollToEnd({ animated: true })}
      >
        {messages.length === 0 ? (
          <View>
            <Text style={[styles.welcome, { color: palette.text.primary }]}>
              What’s on your mind?
            </Text>
            <Text style={[styles.body, { color: palette.text.secondary }]}>
              Say it all at once. I sort it into tasks, events, routines, expenses, notes and your
              journal, and you can undo anything.
            </Text>
            <View style={styles.examples}>
              {NORI_EXAMPLES.map((example) => (
                <Pressable
                  key={example}
                  accessibilityRole="button"
                  accessibilityHint="Puts this example in the message box"
                  onPress={() => setDraft(example)}
                  style={[styles.example, { borderColor: palette.border.subtle }]}
                >
                  <Text style={[styles.body, { color: palette.text.primary }]}>{example}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {messages.map((message) =>
          message.role === 'user' ? (
            <View
              key={message.id}
              style={[styles.userBubble, { backgroundColor: palette.action.primary }]}
            >
              <Text style={[styles.body, { color: palette.action.label }]}>{message.text}</Text>
            </View>
          ) : (
            <View key={message.id} style={styles.reply}>
              {message.entries.length > 0 ? (
                <View style={listStyle}>
                  {message.entries.map((entry) => (
                    <EntryRow
                      key={entry.key}
                      entry={entry}
                      messageId={message.id}
                      conversation={conversation}
                      palette={palette}
                      today={today}
                      onOpenRecord={onOpenRecord}
                    />
                  ))}
                </View>
              ) : null}
              <Text style={[styles.body, { color: palette.text.secondary }]}>
                {message.pending ? 'Sorting…' : message.text}
              </Text>
              {message.results.length > 0 ? (
                <View style={listStyle}>
                  {message.results.map((item) => (
                    <Pressable
                      key={`${item.kind}-${item.id}-${item.date}-${item.time}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${NORI_KINDS[item.kind].label}: ${item.title}`}
                      onPress={() => onOpenRecord(item.kind, item.id)}
                      style={styles.entry}
                    >
                      <View style={[styles.entryIcon, { backgroundColor: palette.action.subtle }]}>
                        <Icon
                          name={NORI_KINDS[item.kind].icon}
                          size={20}
                          color={palette.action.primary}
                        />
                      </View>
                      <View style={styles.entryBody}>
                        <Text style={[styles.entryTitle, { color: palette.text.primary }]}>
                          {item.title}
                        </Text>
                        <Text style={[styles.meta, { color: palette.text.secondary }]}>
                          {describeAnswerItem(item, today)}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          )
        )}
      </ScrollView>

      <View style={styles.foot}>
        <View
          style={[
            styles.composer,
            { backgroundColor: palette.surface, borderColor: palette.border.strong },
          ]}
        >
          <TextInput
            testID="nori-input"
            accessibilityLabel="Message Nori"
            multiline
            maxLength={CAPTURE_MAX_CHARS}
            value={draft}
            onChangeText={setDraft}
            placeholder="Tell Nori anything"
            placeholderTextColor={palette.text.muted}
            style={[styles.input, { color: palette.text.primary }]}
          />
          {canSpeak && !canSend ? (
            <Pressable
              testID="nori-speak"
              accessibilityRole="button"
              accessibilityLabel="Talk to Nori"
              onPress={() => void speak()}
              style={[styles.send, { backgroundColor: palette.action.primary }]}
            >
              <Icon name="microphone" size={22} color={palette.action.label} />
            </Pressable>
          ) : (
            <Pressable
              testID="nori-send"
              accessibilityRole="button"
              accessibilityLabel="Send to Nori"
              accessibilityState={{ disabled: !canSend }}
              disabled={!canSend}
              onPress={send}
              style={[
                styles.send,
                { backgroundColor: canSend ? palette.action.primary : palette.action.disabled },
              ]}
            >
              <Icon
                name="arrow-up"
                size={22}
                color={canSend ? palette.action.label : palette.action.disabledText}
              />
            </Pressable>
          )}
        </View>
        <Text style={[styles.privacy, { color: palette.text.secondary }]}>
          {speechError ??
            (canSpeak
              ? 'Sorted on your phone. Your phone’s speech service turns voice into text.'
              : 'Nori reads this on your device. No AI service sees it.')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.base,
    paddingRight: spacing.xs,
  },
  heading: { fontSize: 22, fontWeight: '700' },
  iconButton: {
    width: touchTargets.mobileMin,
    height: touchTargets.mobileMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  log: { flex: 1 },
  logContent: { padding: spacing.base, gap: spacing.base },
  welcome: { fontSize: 24, fontWeight: '700', marginBottom: spacing.xs },
  body: { fontSize: 16, lineHeight: 23 },
  examples: { marginTop: spacing.base, gap: spacing.sm },
  example: {
    minHeight: touchTargets.mobileMin,
    justifyContent: 'center',
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: 14,
  },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '88%',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: 18,
    borderBottomRightRadius: 4,
  },
  reply: { gap: spacing.sm },
  list: { borderWidth: 1, borderRadius: 16 },
  entry: { flexDirection: 'row', gap: spacing.md, padding: spacing.md },
  entryIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryBody: { flex: 1 },
  entryTitle: { fontSize: 16, fontWeight: '600', lineHeight: 22 },
  undone: { textDecorationLine: 'line-through' },
  meta: { fontSize: 14, lineHeight: 20 },
  alarm: { flexDirection: 'row', gap: 6, marginTop: 2 },
  alarmText: { flex: 1 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  amountInput: {
    flex: 1,
    minHeight: touchTargets.mobileMin,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: 12,
    fontSize: 16,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg },
  textAction: {
    minHeight: touchTargets.mobileMin,
    minWidth: touchTargets.mobileMin,
    justifyContent: 'center',
  },
  textActionLabel: { fontSize: 15, fontWeight: '600' },
  kindAction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  kindChip: {
    minHeight: touchTargets.mobileMin,
    justifyContent: 'center',
    paddingHorizontal: spacing.base,
    borderRadius: radii.pill,
  },
  foot: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 4,
    borderWidth: 1,
    borderRadius: 28,
  },
  input: {
    flex: 1,
    minHeight: touchTargets.mobileMin,
    maxHeight: 140,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 16,
  },
  send: {
    width: touchTargets.mobileMin,
    height: touchTargets.mobileMin,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacy: { marginTop: spacing.xs, fontSize: 13, textAlign: 'center' },
});
