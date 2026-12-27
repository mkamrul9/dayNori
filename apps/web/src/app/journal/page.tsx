'use client';
import { confirmTourRecordLoaded } from '../../tours/recordNavigation';

import { Icon } from '@daynori/ui-web';
import { useTourOptional } from '../../tours/TourContext';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { colors, radii, spacing, typography } from '@daynori/design-tokens';
import {
  Button,
  Card,
  EmptyState,
  JournalEditor,
  RouteAnnouncer,
  Feedback,
  ConflictReviewDialog,
} from '@daynori/ui-web';
import {
  generateInitialRank,
  generateUuid,
  isEntryBackdated,
  resolveJournalTitle,
  type NoteDocument,
  type JournalPromptItem,
} from '@daynori/domain';
import { createApiClient, DaynoriApiClient } from '@daynori/api-client';
import type {
  ConflictRecord,
  DraftRecord,
  ItemHeaderRecord,
  JournalEntryRecord,
  PendingMutationRecord,
  SyncEngine,
} from '@daynori/sync';
import { useCreateRequest } from '../../navigation/createRequest';
import { useShell } from '../../components/ShellContext';
import { toastOutcome, toastSaveNow } from '../../feedback/toast';
import { useAuth } from '../../components/AuthContext';
import { ContextualHelpLink } from '../../components/ContextualHelpLink';
import type { IndexedDbLocalRepository } from '../../data/indexedDbRepository';
import {
  createWorkspaceEngine,
  onWorkspaceChange,
  openLocalWorkspace,
  startWorkspaceEngine,
} from '../../data/localWorkspace';

/**
 * Computes calendar date YYYY-MM-DD for a given timezone.
 */
function getTodayIso(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '10';
    const d = parts.find((p) => p.type === 'day')?.value ?? '16';
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * Adds or subtracts days from a YYYY-MM-DD string safely.
 */
function offsetDateIso(dateIso: string, dayOffset: number): string {
  try {
    const [y, m, d] = dateIso.split('-').map(Number);
    const date = new Date(Date.UTC(y!, m! - 1, d! + dayOffset));
    return date.toISOString().slice(0, 10);
  } catch {
    return dateIso;
  }
}

export default function JournalPage() {
  const tour = useTourOptional();
  const { themeMode } = useShell();
  const { isAuthenticated, openAuthModal, user, workspaceId } = useAuth();
  const palette = colors[themeMode];

  const userTimezone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }, []);

  const todayIso = useMemo(() => getTodayIso(userTimezone), [userTimezone]);

  // Navigation & timeline filter state
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'day' | 'timeline' | 'trash'>('day');
  const [searchQuery, setSearchQuery] = useState('');
  const [suppressSnippets, setSuppressSnippets] = useState(true);
  const [folders, setFolders] = useState<Array<{ id: string; name: string }>>([]);

  // Storage, sync engine, and namespace isolation
  const syncEngineRef = useRef<SyncEngine | null>(null);
  const localRepoRef = useRef<IndexedDbLocalRepository | null>(null);
  // Decides whether a finished save may honestly be described as "on this device".
  const isPersistentRef = useRef(false);
  const apiClientRef = useRef<DaynoriApiClient | null>(null);
  const activeNamespaceRef = useRef<{ userId: string; workspaceId: string } | null>(null);

  // Status & live announcements
  const [localSaveStatus, setLocalSaveStatus] = useState<string>('Ready');
  const [cloudSyncStatus, setCloudSyncStatus] = useState<string>('Synced');
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');

  // Entries and draft data
  const [entries, setEntries] = useState<JournalEntryRecord[]>([]);
  const [pendingDraft, setPendingDraft] = useState<DraftRecord | null>(null);
  const [activeConflict, setActiveConflict] = useState<ConflictRecord | null>(null);
  const [isConflictDialogOpen, setIsConflictDialogOpen] = useState(false);

  // Active writing surface state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntryRecord | null>(null);
  const activeDraftIdRef = useRef<string>(generateUuid());

  const announce = useCallback((msg: string) => {
    setLiveAnnouncement(msg);
    toastOutcome(msg);
  }, []);

  // Reload entries from local repository
  const reloadEntries = useCallback(async () => {
    const repo = localRepoRef.current;
    const currentNamespace = activeNamespaceRef.current;
    if (!repo || !currentNamespace) return;

    try {
      const allEntries = await repo.listJournalEntries(currentNamespace.workspaceId);
      // Guard against stale async resolution across account switch
      if (
        activeNamespaceRef.current?.userId !== currentNamespace.userId ||
        activeNamespaceRef.current?.workspaceId !== currentNamespace.workspaceId
      ) {
        return;
      }
      setEntries(allEntries);

      // Load folders for canonical placement from item headers
      const headers = await repo.listItemHeaders(currentNamespace.workspaceId);
      if (
        activeNamespaceRef.current?.userId === currentNamespace.userId &&
        activeNamespaceRef.current?.workspaceId === currentNamespace.workspaceId
      ) {
        setFolders(
          headers
            .filter((h) => h.kind === 'folder' && !h.deletedAt)
            .map((f) => ({ id: f.id, name: f.title || f.name || 'Untitled folder' }))
        );
      }

      // Check for pending recoverable drafts
      const drafts = await repo.listDrafts(currentNamespace.workspaceId, currentNamespace.userId);
      const journalDraft = drafts.find((d) => d.entityType === 'journal_entry');
      setPendingDraft(journalDraft || null);

      // Check for conflicts
      const conflicts = await repo.listConflicts(currentNamespace.workspaceId);
      const journalConflict = conflicts.find((c) => allEntries.some((e) => e.id === c.entityId));
      setActiveConflict(journalConflict || null);
    } catch {
      // Storage read error handled quietly
    }
  }, []);

  useEffect(() => onWorkspaceChange(() => void reloadEntries()), [reloadEntries]);

  // Midnight date refresh timer for today
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleMidnight = () => {
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
      timer = setTimeout(() => {
        setSelectedDate(getTodayIso(userTimezone));
        scheduleMidnight();
      }, midnight.getTime() - now.getTime());
    };
    scheduleMidnight();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [userTimezone]);

  // Initialize storage & SyncEngine on mount / auth change
  useEffect(() => {
    let isCancelled = false;

    // Reset view state when account/workspace changes to prevent cross-account exposure
    setEntries([]);
    setPendingDraft(null);
    setActiveConflict(null);
    setIsEditorOpen(false);
    setEditingEntry(null);
    setFolders([]);

    if (syncEngineRef.current) {
      void syncEngineRef.current.stop();
      syncEngineRef.current = null;
    }
    if (localRepoRef.current) {
      void localRepoRef.current.close();
      localRepoRef.current = null;
    }

    if (!workspaceId || !user) {
      activeNamespaceRef.current = null;
      setLocalSaveStatus('Signed out');
      setCloudSyncStatus('Not connected');
      return;
    }

    activeNamespaceRef.current = { userId: user.id, workspaceId };

    const client = createApiClient({
      baseUrl: '/api',
    });
    apiClientRef.current = client;

    async function initStorage() {
      try {
        const namespace = { userId: user!.id, workspaceId: workspaceId! };
        const store = await openLocalWorkspace(namespace);
        const repo = store.repository;
        isPersistentRef.current = store.persistent;

        if (isCancelled) {
          await repo.close();
          return;
        }

        localRepoRef.current = repo;
        setLocalSaveStatus(store.persistent ? 'Saved on this device' : 'Saved to your account');

        // Load persisted privacy preferences
        const snapshot = await repo.getPreferenceSnapshot(user!.id);
        const displayPrefs =
          (snapshot?.preferences?.displayPreferences as Record<string, unknown>) || {};
        if (typeof displayPrefs.suppressBodySnippets === 'boolean') {
          setSuppressSnippets(displayPrefs.suppressBodySnippets);
        }

        // Create and start sync engine
        const engine = createWorkspaceEngine(store, namespace, client);
        syncEngineRef.current = engine;

        engine.onEvent((evt) => {
          if (isCancelled) return;
          if (evt.type === 'state_changed') {
            switch (evt.status) {
              case 'synced':
                setCloudSyncStatus('Synced');
                break;
              case 'syncing':
                setCloudSyncStatus('Syncing changes...');
                break;
              case 'saved_locally':
                setCloudSyncStatus(
                  store.persistent
                    ? 'Offline — saved on device'
                    : 'Waiting to sync — keep this tab open'
                );
                break;
              case 'conflict':
                setCloudSyncStatus('Sync conflict detected');
                break;
              case 'error':
                setCloudSyncStatus('Sync error');
                break;
            }
          } else if (evt.type === 'sync_completed') {
            void reloadEntries();
          } else if (evt.type === 'conflict_detected') {
            setActiveConflict(evt.conflict);
            void reloadEntries();
          } else if (evt.type === 'conflict_resolved') {
            setActiveConflict((prev) => (prev?.id === evt.conflictId ? null : prev));
            void reloadEntries();
          }
        });

        await startWorkspaceEngine(engine, store);
        await reloadEntries();
      } catch {
        setLocalSaveStatus('Local storage unavailable');
      }
    }

    void initStorage();

    return () => {
      isCancelled = true;
      if (syncEngineRef.current) {
        void syncEngineRef.current.stop();
        syncEngineRef.current = null;
      }
      if (localRepoRef.current) {
        void localRepoRef.current.close();
        localRepoRef.current = null;
      }
    };
  }, [user, workspaceId, reloadEntries]);

  // Open writing surface for a new entry
  const handleOpenNewEntry = useCallback(
    (targetDate: string = selectedDate) => {
      const newId = tour?.getPracticeCreationId('journal_entry') ?? generateUuid();
      activeDraftIdRef.current = newId;
      setEditingEntry(null);
      setSelectedDate(targetDate);
      setIsEditorOpen(true);
      announce(`Opened reflection writing surface for ${targetDate}`);
    },
    [selectedDate, announce, tour]
  );

  // Open writing surface to edit an existing entry
  const handleEditEntry = useCallback(
    (entry: JournalEntryRecord) => {
      setEditingEntry(entry);
      activeDraftIdRef.current = entry.id;
      setSelectedDate(entry.entryDate);
      setIsEditorOpen(true);
      announce(`Opened editor for ${entry.title || 'journal entry'}`);
      void tour?.captureEvidence(entry.id)({
        type: 'entity_opened',
        entityId: entry.id,
        entityType: 'journal_entry',
        recordLoaded: true,
      });
      if (user?.id && workspaceId)
        void confirmTourRecordLoaded({
          accountUserId: user.id,
          workspaceId,
          entityId: entry.id,
          entityType: 'journal_entry',
        });
    },
    [announce, tour, user?.id, workspaceId]
  );

  useCreateRequest('journal', () => handleOpenNewEntry());

  // Handle URL query parameters (?date=..., ?entryId=..., ?create=true)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const dateParam = params.get('date');
    const entryIdParam = params.get('entryId') || params.get('id');
    const createParam = params.get('create');

    if (dateParam) {
      setSelectedDate(dateParam);
    }

    if (createParam === 'true') {
      handleOpenNewEntry(dateParam || selectedDate);
      return;
    }

    if (entryIdParam) {
      const match = entries.find((e) => e.id === entryIdParam);
      if (match) {
        handleEditEntry(match);
      } else if (localRepoRef.current && workspaceId) {
        void (async () => {
          try {
            const entry = await localRepoRef.current?.getJournalEntry(workspaceId, entryIdParam);
            if (entry) {
              handleEditEntry(entry);
            }
          } catch {
            /* ignore */
          }
        })();
      }
    }
  }, [entries, handleEditEntry, handleOpenNewEntry, selectedDate, workspaceId]);

  // Recover an existing draft
  const handleRecoverDraft = useCallback(() => {
    if (!pendingDraft?.payload) return;
    const p = pendingDraft.payload as {
      entryDate?: string;
      timezone?: string;
      title?: string;
      mood?: string | null;
      prompts?: JournalPromptItem[];
      tags?: string[];
      folderId?: string | null;
      document?: NoteDocument;
      plainText?: string;
      editingEntryId?: string | null;
    };

    if (p.editingEntryId) {
      const match = entries.find((e) => e.id === p.editingEntryId);
      if (match) {
        setEditingEntry({
          ...match,
          title: p.title ?? match.title,
          mood: p.mood ?? match.mood,
          prompts: p.prompts ?? match.prompts,
          tags: p.tags ?? match.tags,
          document: p.document ?? match.document,
          plainText: p.plainText ?? match.plainText,
          folderId: p.folderId !== undefined ? p.folderId : match.folderId,
        });
      }
    } else {
      setEditingEntry({
        id: pendingDraft.id,
        workspaceId: workspaceId ?? '',
        folderId: p.folderId ?? null,
        entryDate: p.entryDate ?? selectedDate,
        timezone: p.timezone ?? userTimezone,
        title: p.title ?? null,
        mood: p.mood ?? null,
        prompts: p.prompts ?? [],
        tags: p.tags ?? [],
        document: p.document ?? {
          version: 1,
          type: 'doc',
          content: [
            {
              id: generateUuid(),
              type: 'paragraph',
              content: [{ type: 'text', text: p.plainText ?? '' }],
            },
          ],
        },
        plainText: p.plainText ?? '',
        wordCount: 0,
        charCount: (p.plainText ?? '').length,
        isDraft: false,
        isArchived: false,
        isPinned: false,
        securityScope: 'standard',
        serverRevision: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
      });
    }

    setPendingDraft(null);
    setIsEditorOpen(true);
    announce('Recovered unsaved draft into editor');
  }, [pendingDraft, entries, workspaceId, selectedDate, userTimezone, announce]);

  // Discard a pending draft
  const handleDiscardDraft = useCallback(async () => {
    if (!pendingDraft || !localRepoRef.current || !workspaceId || !user) return;
    try {
      await localRepoRef.current.deleteDraft(workspaceId, user.id, pendingDraft.id);
      setPendingDraft(null);
      announce('Unsaved draft discarded');
    } catch {
      // Discard error quieted
    }
  }, [pendingDraft, workspaceId, user, announce]);

  // Debounced durable draft persistence during writing
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleDraftChange = useCallback(
    (draftData: {
      title: string;
      entryDate: string;
      timezone: string;
      document: NoteDocument;
      plainText: string;
      mood: string | null;
      prompts: JournalPromptItem[];
      tags: string[];
      folderId?: string | null;
    }) => {
      void import('../../editing/unsavedWork.js').then((m) => m.setUnsavedWork(true));

      const repo = localRepoRef.current;
      const currentNamespace = activeNamespaceRef.current;
      if (!repo || !currentNamespace) return;

      if (draftTimerRef.current) {
        clearTimeout(draftTimerRef.current);
      }

      draftTimerRef.current = setTimeout(async () => {
        try {
          if (
            activeNamespaceRef.current?.userId !== currentNamespace.userId ||
            activeNamespaceRef.current?.workspaceId !== currentNamespace.workspaceId
          ) {
            return;
          }
          await repo.saveDraft({
            id: activeDraftIdRef.current,
            workspaceId: currentNamespace.workspaceId,
            userId: currentNamespace.userId,
            entityType: 'journal_entry',
            entityId: editingEntry?.id ?? activeDraftIdRef.current,
            title: draftData.title || 'Untitled journal draft',
            payload: {
              ...draftData,
              editingEntryId: editingEntry?.id ?? null,
            },
            savedAt: new Date().toISOString(),
            isQuarantined: false,
            quarantinedAt: null,
          });
        } catch {
          // quiet draft error
        }
      }, 300);
    },
    [editingEntry]
  );

  // Serialized autosave executor
  const isSavingRef = useRef(false);
  const pendingSaveRef = useRef<{
    title: string;
    entryDate: string;
    timezone: string;
    document: NoteDocument;
    plainText: string;
    mood: string | null;
    prompts: JournalPromptItem[];
    tags: string[];
    folderId?: string | null;
  } | null>(null);

  // Save journal entry (atomic transaction with mutation intent and local persistence)
  const handleSaveEntry = useCallback(
    async (data: {
      title: string;
      entryDate: string;
      timezone: string;
      document: NoteDocument;
      plainText: string;
      mood: string | null;
      prompts: JournalPromptItem[];
      tags: string[];
      folderId?: string | null;
    }) => {
      const reportMutation = tour?.captureMutation();
      const repo = localRepoRef.current;
      if (!repo || !workspaceId || !user) {
        setLocalSaveStatus('Storage error: not initialized');
        throw new Error('Storage not initialized');
      }

      if (isSavingRef.current) {
        pendingSaveRef.current = data;
        return;
      }

      isSavingRef.current = true;
      setLocalSaveStatus('Saving...');
      const nowIso = new Date().toISOString();
      const isNew = !editingEntry;
      const entryId = editingEntry?.id ?? activeDraftIdRef.current;
      const baseRev = editingEntry?.serverRevision ?? 0;

      const resolvedTitle =
        data.title.trim() ||
        resolveJournalTitle(null, data.entryDate, data.plainText, {
          suppressBodySnippet: suppressSnippets,
        });

      const itemHeader: ItemHeaderRecord = {
        id: entryId,
        workspaceId,
        kind: 'journal',
        title: resolvedTitle,
        folderId: data.folderId ?? null,
        rank: editingEntry ? generateInitialRank(0) : generateInitialRank(0),
        isArchived: editingEntry?.isArchived ?? false,
        isPinned: false,
        securityScope: 'standard',
        serverRevision: baseRev,
        createdAt: editingEntry?.createdAt ?? nowIso,
        updatedAt: nowIso,
        deletedAt: null,
      };

      const wordCount = data.plainText.split(/\s+/).filter(Boolean).length;

      const journalEntry: JournalEntryRecord = {
        id: entryId,
        workspaceId,
        folderId: data.folderId ?? null,
        entryDate: data.entryDate,
        timezone: data.timezone,
        title: data.title.trim() || null,
        mood: data.mood || null,
        prompts: data.prompts,
        tags: data.tags,
        document: data.document,
        plainText: data.plainText,
        wordCount,
        charCount: data.plainText.length,
        isDraft: false,
        isArchived: editingEntry?.isArchived ?? false,
        isPinned: false,
        securityScope: 'standard',
        serverRevision: baseRev,
        createdAt: editingEntry?.createdAt ?? nowIso,
        updatedAt: nowIso,
        deletedAt: null,
      };

      const mutation: PendingMutationRecord = {
        operationId: generateUuid(),
        deviceId: 'web-local',
        workspaceId,
        userId: user.id,
        entityType: 'journal',
        entityId: entryId,
        action: isNew ? 'create' : 'update',
        command: isNew ? 'createJournalEntry' : 'updateJournalEntry',
        baseRevision: baseRev,
        payload: {
          id: entryId,
          entryDate: data.entryDate,
          timezone: data.timezone,
          title: data.title.trim() || null,
          mood: data.mood || null,
          prompts: data.prompts,
          tags: data.tags,
          document: data.document,
          plainText: data.plainText,
          folderId: data.folderId ?? null,
          baseRevision: baseRev,
        },
        dependencyOperationIds: [],
        clientTimestamp: nowIso,
        retryCount: 0,
        status: 'pending',
        lastError: null,
      };

      try {
        await repo.saveItemTransaction(
          itemHeader,
          mutation,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          journalEntry
        );
        void reportMutation?.({
          workspaceId,
          entityId: entryId,
          entityType: 'journal_entry',
          operationId: mutation.operationId,
          command: mutation.command!,
        });

        // Update editingEntry with the saved entry so subsequent saves are updates
        setEditingEntry(journalEntry);
        setLocalSaveStatus(
          isPersistentRef.current ? 'Saved on this device' : 'Saving to your account'
        );
        void import('../../editing/unsavedWork.js').then((m) => m.setUnsavedWork(false));

        // Delete any draft tied to this editing session ONLY after replacement is durable
        await repo.deleteDraft(workspaceId, user.id, activeDraftIdRef.current);
        if (pendingDraft && pendingDraft.id === activeDraftIdRef.current) {
          setPendingDraft(null);
        }

        await reloadEntries();
        announce(`Journal reflection for ${data.entryDate} saved.`);

        // Trigger immediate sync push if engine is running
        if (syncEngineRef.current) {
          void syncEngineRef.current.syncNow().catch(() => {});
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Storage write failed';
        setLocalSaveStatus(`Save error: ${errorMsg}`);
        throw err;
      } finally {
        isSavingRef.current = false;
        if (pendingSaveRef.current) {
          const nextData = pendingSaveRef.current;
          pendingSaveRef.current = null;
          void handleSaveEntry(nextData);
        }
      }
    },
    [editingEntry, workspaceId, user, suppressSnippets, pendingDraft, reloadEntries, announce, tour]
  );

  // Conflict resolution handler
  const handleResolveConflict = useCallback(
    async (
      resolution: 'keep_server' | 'keep_local' | 'save_copy' | 'merge',
      customPayload?: Record<string, unknown>
    ) => {
      const engine = syncEngineRef.current;
      const repo = localRepoRef.current;
      const currentNamespace = activeNamespaceRef.current;
      if (!engine || !repo || !currentNamespace || !activeConflict) return;

      try {
        await engine.resolveConflict(activeConflict.id, resolution, customPayload);
        setActiveConflict(null);
        setIsConflictDialogOpen(false);
        await reloadEntries();
        announce(`Conflict resolved with ${resolution.replace('_', ' ')}.`);
      } catch (err) {
        setLocalSaveStatus(err instanceof Error ? err.message : 'Conflict resolution failed');
      }
    },
    [activeConflict, reloadEntries, announce]
  );

  // Privacy snippet toggle persisting to account preferences
  const handleToggleSnippets = useCallback(async () => {
    const nextVal = !suppressSnippets;
    setSuppressSnippets(nextVal);
    const repo = localRepoRef.current;
    const currentNamespace = activeNamespaceRef.current;
    if (repo && currentNamespace) {
      try {
        const snapshot = await repo.getPreferenceSnapshot(currentNamespace.userId);
        const existingPrefs = (snapshot?.preferences as Record<string, unknown>) || {};
        const existingDisplay = (existingPrefs.displayPreferences as Record<string, unknown>) || {};
        const updatedDisplay = {
          theme: (existingDisplay.theme as 'system' | 'light' | 'dark') || 'system',
          compactMode: Boolean(existingDisplay.compactMode),
          journalPreviewHidden:
            existingDisplay.journalPreviewHidden !== undefined
              ? Boolean(existingDisplay.journalPreviewHidden)
              : true,
          suppressBodySnippets: nextVal,
        };
        await repo.savePreferenceSnapshot({
          userId: currentNamespace.userId,
          preferences: {
            ...existingPrefs,
            displayPreferences: updatedDisplay,
          },
          schemaVersion: snapshot?.schemaVersion ?? 1,
          revision: (snapshot?.revision ?? 0) + 1,
          updatedAt: new Date().toISOString(),
        });
        if (apiClientRef.current) {
          void apiClientRef.current
            .updateUserPreferences({
              preferences: updatedDisplay,
            })
            .catch(() => {});
        }
      } catch {
        // quiet
      }
    }
  }, [suppressSnippets]);

  // Trash an entry
  const handleTrashEntry = useCallback(
    async (entry: JournalEntryRecord) => {
      const repo = localRepoRef.current;
      if (!repo || !workspaceId || !user) return;

      const nowIso = new Date().toISOString();
      const itemHeader: ItemHeaderRecord = {
        id: entry.id,
        workspaceId,
        kind: 'journal',
        title: entry.title || resolveJournalTitle(null, entry.entryDate, entry.plainText),
        folderId: entry.folderId ?? null,
        rank: generateInitialRank(0),
        isArchived: entry.isArchived,
        isPinned: false,
        securityScope: 'standard',
        serverRevision: entry.serverRevision,
        createdAt: entry.createdAt,
        updatedAt: nowIso,
        deletedAt: nowIso,
      };

      const updatedJournal: JournalEntryRecord = {
        ...entry,
        deletedAt: nowIso,
        updatedAt: nowIso,
      };

      const mutation: PendingMutationRecord = {
        operationId: generateUuid(),
        deviceId: 'web-local',
        workspaceId,
        userId: user.id,
        entityType: 'journal',
        entityId: entry.id,
        action: 'delete',
        command: 'trashJournalEntry',
        baseRevision: entry.serverRevision,
        payload: {
          baseRevision: entry.serverRevision,
        },
        dependencyOperationIds: [],
        clientTimestamp: nowIso,
        retryCount: 0,
        status: 'pending',
        lastError: null,
      };

      try {
        await repo.saveItemTransaction(
          itemHeader,
          mutation,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          updatedJournal
        );
        setIsEditorOpen(false);
        setEditingEntry(null);
        await reloadEntries();
        announce('Moved entry to Trash');
        if (syncEngineRef.current) {
          void syncEngineRef.current.syncNow().catch(() => {});
        }
      } catch {
        announce('Failed to move entry to Trash');
      }
    },
    [workspaceId, user, reloadEntries, announce]
  );

  // Restore an entry from Trash
  const handleRestoreEntry = useCallback(
    async (entry: JournalEntryRecord) => {
      const repo = localRepoRef.current;
      if (!repo || !workspaceId || !user) return;

      const nowIso = new Date().toISOString();
      const itemHeader: ItemHeaderRecord = {
        id: entry.id,
        workspaceId,
        kind: 'journal',
        title: entry.title || resolveJournalTitle(null, entry.entryDate, entry.plainText),
        folderId: entry.folderId ?? null,
        rank: generateInitialRank(0),
        isArchived: entry.isArchived,
        isPinned: false,
        securityScope: 'standard',
        serverRevision: entry.serverRevision,
        createdAt: entry.createdAt,
        updatedAt: nowIso,
        deletedAt: null,
      };

      const updatedJournal: JournalEntryRecord = {
        ...entry,
        deletedAt: null,
        updatedAt: nowIso,
      };

      const mutation: PendingMutationRecord = {
        operationId: generateUuid(),
        deviceId: 'web-local',
        workspaceId,
        userId: user.id,
        entityType: 'journal',
        entityId: entry.id,
        action: 'update',
        command: 'restoreJournalEntry',
        baseRevision: entry.serverRevision,
        payload: {
          baseRevision: entry.serverRevision,
        },
        dependencyOperationIds: [],
        clientTimestamp: nowIso,
        retryCount: 0,
        status: 'pending',
        lastError: null,
      };

      try {
        await repo.saveItemTransaction(
          itemHeader,
          mutation,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          updatedJournal
        );
        await reloadEntries();
        announce('Restored entry from Trash');
        if (syncEngineRef.current) {
          void syncEngineRef.current.syncNow().catch(() => {});
        }
      } catch {
        announce('Failed to restore entry');
      }
    },
    [workspaceId, user, reloadEntries, announce]
  );

  // Filtered entries for current view
  const visibleEntries = useMemo(() => {
    return entries.filter((e) => {
      if (viewMode === 'trash') {
        return Boolean(e.deletedAt);
      }
      if (e.deletedAt) return false;

      // In search mode, search across all non-deleted entries
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = (e.title ?? '').toLowerCase().includes(q);
        const matchesTags = (e.tags ?? []).some((t) => t.toLowerCase().includes(q));
        const matchesMood = (e.mood ?? '').toLowerCase().includes(q);
        const matchesBody = (e.plainText ?? '').toLowerCase().includes(q);
        return matchesTitle || matchesTags || matchesMood || matchesBody;
      }

      if (viewMode === 'day') {
        return e.entryDate === selectedDate;
      }

      return true; // timeline view
    });
  }, [entries, viewMode, searchQuery, selectedDate]);

  if (!isAuthenticated) {
    return (
      <div
        style={{
          maxWidth: '860px',
          margin: '0 auto',
          padding: `${spacing.lg}px ${spacing.base}px`,
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        <EmptyState
          id="journal-auth-required"
          title="Sign in required to view your Journal"
          description="Your reflection journal contains private records. Sign in or create an account to access your personal timeline."
          actionLabel="Sign In or Create Account"
          onAction={() => openAuthModal('/journal')}
          themeMode={themeMode}
          icon={<Icon name="lock" size={32} />}
        />
      </div>
    );
  }

  // Active Writing / Editing Full Screen Surface
  if (isEditorOpen) {
    return (
      <main
        id="main-content"
        style={{
          maxWidth: '920px',
          margin: '0 auto',
          padding: `${spacing.base}px`,
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        <RouteAnnouncer message={liveAnnouncement} />
        <ContextualHelpLink articleId="help.journal-privacy" label="Writing Help" />
        <JournalEditor
          id={editingEntry?.id ?? activeDraftIdRef.current}
          initialTitle={editingEntry?.title ?? ''}
          initialEntryDate={editingEntry?.entryDate ?? selectedDate}
          initialTimezone={editingEntry?.timezone ?? userTimezone}
          initialDocument={editingEntry?.document}
          initialPlainText={editingEntry?.plainText ?? ''}
          initialMood={editingEntry?.mood ?? null}
          initialPrompts={editingEntry?.prompts ?? []}
          initialTags={editingEntry?.tags ?? []}
          initialFolderId={editingEntry?.folderId ?? null}
          folders={folders}
          themeMode={themeMode}
          localSaveStatus={localSaveStatus}
          cloudSyncStatus={cloudSyncStatus}
          conflict={
            activeConflict
              ? {
                  serverRevision: activeConflict.serverRevision,
                  serverTitle: (activeConflict.serverState as { title?: string })?.title,
                }
              : null
          }
          onDraftChange={handleDraftChange}
          onSave={handleSaveEntry}
          onResolveConflict={handleResolveConflict}
          onTrash={editingEntry ? () => handleTrashEntry(editingEntry) : undefined}
          onClose={() => {
            void import('../../editing/unsavedWork.js').then((m) => m.setUnsavedWork(false));
            setIsEditorOpen(false);
            setEditingEntry(null);
          }}
          autoFocus={true}
          onSaveNow={toastSaveNow}
        />
      </main>
    );
  }

  return (
    <main id="main-content" className="dn-page">
      <RouteAnnouncer message={liveAnnouncement} />

      <div className="dn-page-head">
        <h1>Journal</h1>
        <Button
          variant="primary"
          themeMode={themeMode}
          data-testid="write-entry-button"
          data-tour-target={!isEditorOpen ? 'journal.entry.save' : undefined}
          onClick={() => handleOpenNewEntry(selectedDate)}
        >
          Write
        </Button>
      </div>

      {/* Conflict Notice Banner */}
      {activeConflict && (
        <div style={{ marginBottom: `${spacing.base}px` }}>
          <Feedback
            severity="warning"
            message={`Conflict detected: ${activeConflict.conflictReason}. Local intent preserved until resolved.`}
            actionLabel="Review Conflict"
            onAction={() => setIsConflictDialogOpen(true)}
            onDismiss={() => setActiveConflict(null)}
            themeMode={themeMode}
          />
        </div>
      )}

      {/* Recoverable Draft Notice Banner */}
      {pendingDraft && (
        <div
          data-testid="journal-draft-recovery-banner"
          style={{
            marginBottom: `${spacing.base}px`,
            padding: `${spacing.sm}px ${spacing.base}px`,
            backgroundColor: palette.action.subtle,
            border: `1px solid ${palette.border.subtle}`,
            borderRadius: `${radii.sm}px`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: `${spacing.sm}px`,
          }}
        >
          <div>
            <span style={{ fontWeight: 600, color: palette.action.subtleText }}>
              <Icon name="note" /> Recoverable draft found
            </span>
            <span style={{ marginLeft: '8px', fontSize: '13px', color: palette.text.secondary }}>
              Unsaved draft from {new Date(pendingDraft.savedAt).toLocaleTimeString()}
            </span>
          </div>
          <div style={{ display: 'flex', gap: `${spacing.xs}px` }}>
            <Button
              size="compact"
              variant="subtle"
              themeMode={themeMode}
              onClick={handleDiscardDraft}
            >
              Discard
            </Button>
            <Button
              size="compact"
              variant="primary"
              themeMode={themeMode}
              data-testid="recover-draft-button"
              onClick={handleRecoverDraft}
            >
              Resume Writing
            </Button>
          </div>
        </div>
      )}

      <div className="dn-tab-bar">
        <div role="tablist" aria-label="Journal views" className="dn-tabs">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'day'}
            data-testid="tab-day-view"
            onClick={() => setViewMode('day')}
          >
            Day
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'timeline'}
            data-testid="tab-timeline-view"
            onClick={() => setViewMode('timeline')}
          >
            All entries
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'trash'}
            data-testid="tab-trash-view"
            onClick={() => setViewMode('trash')}
          >
            Trash
          </button>
        </div>
        <button
          type="button"
          className="dn-icon-button"
          aria-label="Search journal"
          aria-expanded={isSearchOpen}
          aria-controls="journal-search"
          onClick={() => {
            // Closing the field must not leave an invisible filter behind.
            if (isSearchOpen) setSearchQuery('');
            setIsSearchOpen(!isSearchOpen);
          }}
        >
          <Icon name={isSearchOpen ? 'x' : 'search'} size={20} />
        </button>
        <button
          type="button"
          className="dn-icon-button"
          data-testid="toggle-snippets-button"
          aria-pressed={!suppressSnippets}
          aria-label="Show the first lines of each entry"
          onClick={handleToggleSnippets}
        >
          <Icon name={suppressSnippets ? 'eye' : 'eye-off'} size={20} />
        </button>
      </div>

      {isSearchOpen ? (
        <div
          id="journal-search"
          role="search"
          className="dn-field-row"
          style={{ marginBottom: `${spacing.base}px` }}
        >
          <input
            id="journal-search-input"
            type="search"
            className="dn-input"
            aria-label="Search journal"
            placeholder="Search your journal"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
        </div>
      ) : null}

      {viewMode === 'day' && !searchQuery.trim() ? (
        <div data-testid="journal-date-stepper" className="dn-date-bar">
          <button
            type="button"
            className="dn-icon-button"
            aria-label="Previous day"
            data-testid="prev-day-button"
            onClick={() => setSelectedDate((d) => offsetDateIso(d, -1))}
          >
            <Icon name="chevron-left" size={20} />
          </button>
          <input
            type="date"
            className="dn-input"
            value={selectedDate}
            data-testid="journal-date-picker"
            aria-label="Jump to a date"
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
          />
          <button
            type="button"
            className="dn-icon-button"
            aria-label="Next day"
            data-testid="next-day-button"
            onClick={() => setSelectedDate((d) => offsetDateIso(d, 1))}
          >
            <Icon name="chevron-right" size={20} />
          </button>
          {selectedDate !== todayIso ? (
            <Button
              size="compact"
              variant="subtle"
              themeMode={themeMode}
              data-testid="today-jump-button"
              onClick={() => setSelectedDate(todayIso)}
            >
              Today
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Entries List or Empty State */}
      {visibleEntries.length === 0 ? (
        <EmptyState
          id="journal-empty-state"
          title={
            searchQuery.trim()
              ? 'No matching journal entries'
              : viewMode === 'trash'
                ? 'Trash is empty'
                : viewMode === 'timeline'
                  ? 'No entries yet'
                  : selectedDate === todayIso
                    ? 'Nothing written today'
                    : 'Nothing written on this day'
          }
          description={
            searchQuery.trim()
              ? 'Try adjusting your search terms or clearing the query.'
              : viewMode === 'trash'
                ? 'Items moved to trash will appear here for recovery.'
                : 'Take a quiet moment to write about your day.'
          }
          themeMode={themeMode}
          icon={<Icon name={viewMode === 'trash' ? 'trash' : 'book'} size={28} />}
        />
      ) : (
        <div
          role="feed"
          aria-label="Journal entries"
          style={{ display: 'flex', flexDirection: 'column', gap: `${spacing.base}px` }}
        >
          {visibleEntries.map((entry) => {
            const displayTitle = resolveJournalTitle(
              entry.title,
              entry.entryDate,
              entry.plainText,
              { suppressBodySnippet: suppressSnippets }
            );

            return (
              <Card key={entry.id} variant="calm" themeMode={themeMode}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    marginBottom: '4px',
                    flexWrap: 'wrap',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: palette.action.primary,
                      }}
                    >
                      <Icon name="calendar" /> {entry.entryDate}
                    </span>
                    {isEntryBackdated(entry.entryDate, entry.createdAt, entry.timezone) && (
                      <span
                        data-testid="entry-backdated-badge"
                        style={{
                          fontSize: '11px',
                          padding: '2px 6px',
                          borderRadius: `${radii.pill}px`,
                          backgroundColor: palette.accent.subtle,
                          color: palette.accent.label,
                          fontWeight: 600,
                        }}
                      >
                        <Icon name="clock" /> Backdated
                      </span>
                    )}
                    {entry.mood && (
                      <span
                        data-testid={`entry-mood-${entry.mood}`}
                        style={{
                          fontSize: '12px',
                          padding: '2px 8px',
                          borderRadius: `${radii.pill}px`,
                          backgroundColor: palette.surfaceRaised,
                          color: palette.text.primary,
                        }}
                      >
                        Mood: {entry.mood}
                      </span>
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {viewMode === 'trash' ? (
                      <Button
                        size="compact"
                        variant="subtle"
                        themeMode={themeMode}
                        data-testid={`restore-entry-${entry.id}`}
                        onClick={() => handleRestoreEntry(entry)}
                      >
                        Restore
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="compact"
                          variant="subtle"
                          themeMode={themeMode}
                          data-testid={`edit-entry-${entry.id}`}
                          data-tour-target="journal.entry.practice"
                          onClick={() => handleEditEntry(entry)}
                        >
                          <Icon name="edit" /> Edit
                        </Button>
                        <Button
                          size="compact"
                          variant="subtle"
                          themeMode={themeMode}
                          data-testid={`trash-entry-${entry.id}`}
                          aria-label={`Move “${displayTitle}” to Trash`}
                          onClick={() => handleTrashEntry(entry)}
                        >
                          <Icon name="trash" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                <h2
                  tabIndex={0}
                  role="button"
                  data-testid={`entry-title-${entry.id}`}
                  onClick={() => handleEditEntry(entry)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleEditEntry(entry);
                    }
                  }}
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: `${typography.webScale.sectionHeading}px`,
                    fontWeight: 700,
                    color: palette.text.primary,
                    cursor: 'pointer',
                  }}
                >
                  {displayTitle}
                </h2>

                {/* Privacy Snippet: suppressed by default */}
                {!suppressSnippets && entry.plainText && (
                  <p
                    data-testid={`entry-snippet-${entry.id}`}
                    style={{
                      margin: '0 0 8px 0',
                      fontSize: `${typography.webScale.body}px`,
                      color: palette.text.secondary,
                      lineHeight: typography.lineHeight.relaxed,
                      whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {entry.plainText.slice(0, 160)}
                    {entry.plainText.length > 160 ? '…' : ''}
                  </p>
                )}

                {/* Tags Bar */}
                {entry.tags && entry.tags.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      gap: '4px',
                      flexWrap: 'wrap',
                      marginTop: '6px',
                    }}
                  >
                    {entry.tags.map((t) => (
                      <span
                        key={t}
                        style={{
                          fontSize: '11px',
                          padding: '2px 8px',
                          borderRadius: `${radii.pill}px`,
                          backgroundColor: palette.action.subtle,
                          color: palette.action.subtleText,
                          fontWeight: 500,
                        }}
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <div style={{ marginTop: `${spacing.lg}px` }}>
        <ContextualHelpLink articleId="help.journal-privacy" label="Journal privacy" />
      </div>

      <ConflictReviewDialog
        isOpen={isConflictDialogOpen && !!activeConflict}
        onClose={() => setIsConflictDialogOpen(false)}
        conflict={activeConflict}
        onResolve={handleResolveConflict}
        themeMode={themeMode}
      />
    </main>
  );
}
