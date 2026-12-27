import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, touchTargets, type ThemeMode } from '@daynori/design-tokens';
import { Icon, MobileButton, MobileModalSheet, MobileTextField } from '@daynori/ui-mobile';
import type { CreateDraft } from '../navigation/types';

export interface CreateSheetProps {
  visible: boolean;
  onClose: () => void;
  themeMode: ThemeMode;
  initialDraft?: CreateDraft;
  onDraftChange?: (draft: CreateDraft) => void;
  onCreateItem: (item: CreateDraft) => void | Promise<void>;
  onRecordAudio?: () => void;
  /** Leave this sheet for a screen with its own form. */
  onOpen: (place: 'files' | 'expenses') => void;
  /** Phase 79: notify tour engine of real create-sheet actions. */
  onTourEvidence?: (type: CreateDraft['type']) => void;
  testID?: string;
}

export const CreateSheet: React.FC<CreateSheetProps> = ({
  visible,
  onClose,
  themeMode,
  initialDraft,
  onDraftChange,
  onCreateItem,
  onRecordAudio,
  onOpen,
  onTourEvidence,
  testID = 'create-sheet',
}) => {
  const palette = colors[themeMode];
  const [itemType, setItemType] = useState<CreateDraft['type']>(initialDraft?.type || 'task');
  const [title, setTitle] = useState(initialDraft?.title || '');
  const [details, setDetails] = useState(initialDraft?.details || '');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);

  const updateDraft = (newType: CreateDraft['type'], newTitle: string, newDetails: string) => {
    if (onDraftChange) {
      onDraftChange({ type: newType, title: newTitle, details: newDetails });
    }
  };

  const handleTypeSelect = (type: CreateDraft['type'] | 'expense') => {
    // These need more than a title, so they open the screen that has their form.
    if (type === 'expense') return onOpen('expenses');
    if (type === 'file') {
      onTourEvidence?.(type);
      return onOpen('files');
    }
    setItemType(type);
    updateDraft(type, title, details);
    onTourEvidence?.(type);
  };

  const handleTitleChange = (text: string) => {
    setTitle(text);
    if (error) setError(null);
    updateDraft(itemType, text, details);
  };

  const handleDetailsChange = (text: string) => {
    setDetails(text);
    updateDraft(itemType, title, text);
  };

  const handleSubmit = async () => {
    if (saving.current) return;
    if (!title.trim()) {
      setError('Give it a title first');
      return;
    }
    saving.current = true;
    setIsSaving(true);
    try {
      await onCreateItem({ type: itemType, title: title.trim(), details: details.trim() });
      setTitle('');
      setDetails('');
      setError(null);
      onDraftChange?.({ type: itemType, title: '', details: '' });
      onClose();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      // Keep drafts; surface a safe actionable reason (never key material).
      const safe =
        raw.match(
          /\b(Sign in and open your workspace|Choose a file in Library|Please provide a title|NO_SECURE_RANDOM|KEY_NOT_FOUND|KEY_INVALIDATED_OR_MISMATCH|SQLCIPHER_UNAVAILABLE|StorageUnavailableError)\b/
        )?.[1] ?? null;
      setError(
        safe
          ? `That couldn’t be saved (${safe}). What you typed is still here.`
          : 'That couldn’t be saved. What you typed is still here, so try again.'
      );
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  };

  return (
    <MobileModalSheet
      visible={visible}
      onClose={() => {
        if (!saving.current) onClose();
      }}
      title="What would you like to add?"
      themeMode={themeMode}
      testID={testID}
    >
      <View style={styles.content}>
        {/* Type Selector Buttons */}
        <View style={styles.typeSelectorRow}>
          {(
            [
              { key: 'task', label: 'Task', icon: 'check-square' },
              { key: 'routine', label: 'Routine', icon: 'repeat' },
              { key: 'note', label: 'Note', icon: 'note' },
              { key: 'journal', label: 'Journal', icon: 'book' },
              { key: 'file', label: 'File', icon: 'upload' },
              { key: 'expense', label: 'Expense', icon: 'wallet' },
            ] as const
          ).map((t) => {
            const isSelected = itemType === t.key;
            const itemColor = isSelected ? palette.action.label : palette.text.primary;
            return (
              <Pressable
                key={t.key}
                testID={`create-type-${t.key}`}
                accessibilityRole="button"
                accessibilityLabel={t.label}
                accessibilityState={{ selected: isSelected }}
                onPress={() => handleTypeSelect(t.key)}
                disabled={isSaving}
                style={[
                  styles.typeButton,
                  {
                    backgroundColor: isSelected ? palette.action.primary : palette.surfaceRaised,
                    borderColor: isSelected ? palette.action.primary : palette.border.subtle,
                  },
                ]}
              >
                <Icon name={t.icon} size={15} color={itemColor} />
                <Text style={[styles.typeButtonText, { color: itemColor, marginLeft: 4 }]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Inputs — stable testIDs distinct from type chips and submit */}
        <MobileTextField
          testID="create-title-input"
          label="Title"
          placeholder={
            {
              task: 'What needs doing?',
              routine: 'What do you repeat?',
              note: 'What is it about?',
              journal: 'How was today?',
              file: '',
            }[itemType]
          }
          value={title}
          editable={!isSaving}
          onChangeText={handleTitleChange}
          errorMessage={error || undefined}
          themeMode={themeMode}
        />

        <MobileTextField
          testID="create-details-input"
          label="Details (optional)"
          placeholder="Anything else"
          value={details}
          editable={!isSaving}
          onChangeText={handleDetailsChange}
          multiline={true}
          numberOfLines={3}
          themeMode={themeMode}
        />

        {onRecordAudio && (
          <View style={{ marginTop: spacing.sm }}>
            <MobileButton
              variant="secondary"
              themeMode={themeMode}
              onPress={() => {
                onClose();
                onRecordAudio();
              }}
              disabled={isSaving}
              accessibilityLabel="Record voice memo"
            >
              <Icon name="microphone" /> Record Voice Memo
            </MobileButton>
          </View>
        )}

        <View style={styles.actionRow}>
          <MobileButton
            testID="create-submit-btn"
            variant="primary"
            themeMode={themeMode}
            onPress={() => void handleSubmit()}
            disabled={isSaving}
            accessibilityLabel={`Submit create ${itemType}`}
          >
            {isSaving ? 'Saving…' : `Save ${itemType === 'journal' ? 'entry' : itemType}`}
          </MobileButton>
          <View style={{ height: spacing.xs }} />
          <MobileButton
            testID="create-cancel-btn"
            variant="subtle"
            themeMode={themeMode}
            onPress={onClose}
            disabled={isSaving}
            accessibilityLabel="Cancel item creation"
          >
            Cancel
          </MobileButton>
        </View>
      </View>
    </MobileModalSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingVertical: spacing.sm,
  },
  typeSelectorRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  typeButton: {
    flex: 1,
    minHeight: touchTargets.mobileMin, // 48dp minimum touch target
    borderRadius: radii.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  typeButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  actionRow: {
    marginTop: spacing.md,
  },
});
