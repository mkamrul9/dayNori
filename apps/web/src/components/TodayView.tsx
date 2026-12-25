'use client';
import { confirmTourRecordLoaded } from '../tours/recordNavigation';

import { Icon } from '@daynori/ui-web';
import React, { useState, useEffect, useRef, useId, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useTourOptional } from '../tours/TourContext';
import { colors, radii, spacing, typography } from '@daynori/design-tokens';
import {
  Button,
  Card,
  EmptyState,
  Feedback,
  RoutineRow,
  RoutineDetailEditor,
  RoutineHistoryViewer,
  SyncStatusBadge,
  type SyncStatusKind,
} from '@daynori/ui-web';
import { useShell } from './ShellContext';
import { useAuth } from './AuthContext';
import { useNori } from '../nori/NoriContext';
import { NoriComposer } from '../nori/NoriComposer';
import type { IndexedDbLocalRepository } from '../data/indexedDbRepository';
import {
  createWorkspaceEngine,
  onWorkspaceChange,
  openLocalWorkspace,
  startWorkspaceEngine,
  type LocalWorkspaceStore,
} from '../data/localWorkspace';
import {
  type SyncEngine,
  type RoutineRecord,
  type RoutineOccurrenceRecord,
  type TaskRecord,
  type CalendarEventRecord,
  type ItemHeaderRecord,
  type CloudSyncStatus,
} from '@daynori/sync';
import { ApiClientError } from '@daynori/api-client';
import { createWebApiClient } from '../data/webApiClient';
import {
  skyFor,
  getCalendarDateInTimezone,
  addCalendarDays,
  calculatePlannedInstant,
  computeDeterministicOccurrenceId,
  isRoutineScheduledOnDate,
  calculateGentleProgress,
  reconcileOccurrencesOnScheduleChange,
  selectApplicableScheduleRule,
  isTaskDueToday,
  isTaskOverdue,
  type RoutineFrequency,
  type Weekday,
  type RoutineOccurrenceStatus,
  type RoutineTemplateRule,
  type RoutineOccurrenceTransition,
  getDefaultHomeLayout,
  sanitizeAndMigrateHomeLayout,
  reorderWidgets,
  reorderModuleShortcuts,
  validateCustomLabel,
  filterRecentItemsForPrivacy,
  DEFAULT_WIDGET_LABELS,
  DEFAULT_MODULE_LABELS,
  UnsupportedLayoutVersionError,
  type HomeLayout,
  type HomeWidgetId,
  type ModuleShortcutId,
  type RecentItemEntry,
} from '@daynori/domain';

const MODULE_SHORTCUT_HREFS: Record<ModuleShortcutId, string> = {
  today: '/today',
  plan: '/plan',
  library: '/library',
  journal: '/journal',
  notes: '/library?type=notes',
  tasks: '/plan',
  routines: '/today',
  calendar: '/plan/calendar',
  files: '/library?type=files',
  knowledge: '/library?type=knowledge',
};

const MODULE_SHORTCUT_ICONS: Record<ModuleShortcutId, string> = {
  today: 'sun',
  plan: 'clipboard',
  library: 'library',
  journal: 'book',
  notes: 'note',
  tasks: 'check',
  routines: 'repeat',
  calendar: 'calendar',
  files: 'folder',
  knowledge: 'bulb',
};

function getRecentItemHref(item: RecentItemEntry): string {
  switch (item.type) {
    case 'note':
      return `/library?folderId=${item.folderId || ''}&noteId=${item.id}`;
    case 'task':
      return `/plan?taskId=${item.id}`;
    case 'routine':
      return `/today?routineId=${item.id}`;
    case 'file':
      return `/library?fileId=${item.id}`;
    case 'journal':
      return `/journal?entryId=${item.id}`;
    default:
      return '/';
  }
}

function toSyncBadgeStatus(status: CloudSyncStatus, persistent: boolean): SyncStatusKind {
  if (status === 'synced') return 'synced';
  if (status === 'saved_locally') return persistent ? 'device' : 'waiting';
  if (status === 'error' || status === 'conflict' || status === 'needs_attention') return 'error';
  return 'waiting';
}

interface AgendaEntry {
  key: string;
  title: string;
  href: string;
  icon: string;
  date: string;
  lastDate: string;
  time: string | null;
  /** Orders entries within a day; empty for whole-day entries, which lead it. */
  sortKey: string;
}

function formatClock(instant: Date, timezone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: timezone,
  }).format(instant);
}

function formatAgendaDay(date: string, today: string): string {
  if (date === addCalendarDays(today, 1)) return 'Tomorrow';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

function toAgendaEvent(event: CalendarEventRecord, timezone: string): AgendaEntry {
  const start = !event.allDay && event.startAt ? new Date(event.startAt) : null;
  const date = start ? getCalendarDateInTimezone(start, timezone) : (event.startDate ?? '');
  const lastDate =
    start && event.endAt
      ? // An event ending exactly at midnight belongs to the day before.
        getCalendarDateInTimezone(new Date(Date.parse(event.endAt) - 1), timezone)
      : (event.endDate ?? date);
  return {
    key: `event-${event.id}`,
    title: event.title,
    href: '/plan/calendar',
    icon: 'calendar',
    date,
    lastDate: lastDate < date ? date : lastDate,
    time: start ? formatClock(start, timezone) : 'All day',
    sortKey: start ? start.toISOString() : '',
  };
}

function byAgendaTime(a: AgendaEntry, b: AgendaEntry): number {
  return a.date.localeCompare(b.date) || a.sortKey.localeCompare(b.sortKey);
}

function AgendaList({ entries, today }: { entries: AgendaEntry[]; today?: string }) {
  return (
    <ul className="dn-list">
      {entries.map((entry) => (
        <li key={entry.key}>
          <Link href={entry.href} className="dn-row">
            <Icon name={entry.icon} size={20} color="var(--dn-action)" />
            <span className="dn-row-title">{entry.title}</span>
            <span className="dn-row-meta">
              {[today ? formatAgendaDay(entry.date, today) : null, entry.time]
                .filter(Boolean)
                .join(', ')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function TaskCheckRow({
  task,
  timezone,
  overdue = false,
  onToggle,
}: {
  task: TaskRecord;
  timezone: string;
  overdue?: boolean;
  onToggle: (id: string) => void;
}) {
  const done = task.status === 'completed';
  const meta = overdue
    ? 'Overdue'
    : task.deadline.type === 'timed'
      ? formatClock(new Date(task.deadline.timestamp), timezone)
      : task.priority === 'urgent'
        ? 'Urgent'
        : task.priority === 'high'
          ? 'High priority'
          : null;
  return (
    <li className="dn-row" data-done={done}>
      <label className="dn-check">
        <input
          type="checkbox"
          id={`check-${task.id}`}
          checked={done}
          onChange={() => onToggle(task.id)}
          aria-label={`Mark "${task.title}" as ${done ? 'incomplete' : 'complete'}`}
        />
      </label>
      <Link href={`/plan?taskId=${task.id}`} className="dn-row-title">
        {task.title}
      </Link>
      {meta ? (
        <span className="dn-row-meta" data-tone={overdue ? 'danger' : undefined}>
          {meta}
        </span>
      ) : null}
    </li>
  );
}

export const TodayView: React.FC = () => {
  const tour = useTourOptional();
  const liveRegionId = useId();
  const { themeMode, themePreference, setTheme, activeModal } = useShell();
  const palette = colors[themeMode];
  const nori = useNori();
  const { workspaceId, user, csrfToken, preferences: authPreferences } = useAuth();

  // Viewing timezone from account preferences with device timezone fallback
  const savedAccountTimezone = authPreferences?.timeZone;
  const [viewingTimezone, setViewingTimezone] = useState<string>(() => {
    return (
      savedAccountTimezone ||
      (() => {
        try {
          return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        } catch {
          return 'UTC';
        }
      })()
    );
  });

  useEffect(() => {
    if (savedAccountTimezone && savedAccountTimezone !== viewingTimezone) {
      setViewingTimezone(savedAccountTimezone);
    }
  }, [savedAccountTimezone, viewingTimezone]);

  // Current calendar reference time
  const [currentNow, setCurrentNow] = useState<Date>(() => new Date());

  // Calculate Today and Yesterday calendar dates in user's viewing timezone
  const todayDate = useMemo(() => {
    return getCalendarDateInTimezone(currentNow, viewingTimezone);
  }, [currentNow, viewingTimezone]);

  const yesterdayDate = useMemo(() => {
    return addCalendarDays(todayDate, -1);
  }, [todayDate]);

  // Routines & Occurrences state
  const [routines, setRoutines] = useState<RoutineRecord[]>([]);
  const [occurrences, setOccurrences] = useState<RoutineOccurrenceRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [events, setEvents] = useState<CalendarEventRecord[]>([]);
  const [recentItems, setRecentItems] = useState<RecentItemEntry[]>([]);
  const [workspaceFolders, setWorkspaceFolders] = useState<Array<{ id: string; name: string }>>([]);

  // Phase 30 Customization & Personalization State
  const [homeLayout, setHomeLayout] = useState<HomeLayout>(() => getDefaultHomeLayout());
  const [preferencesRevision, setPreferencesRevision] = useState<number>(0);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [isOverdueExpanded, setIsOverdueExpanded] = useState(false);
  const [isSavingLayout, setIsSavingLayout] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [hasUnsupportedVersion, setHasUnsupportedVersion] = useState(false);
  const [conflictState, setConflictState] = useState<{
    serverRevision: number;
    serverLayout: HomeLayout;
  } | null>(null);

  // Editor & History modal states
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<RoutineRecord | null>(null);
  const [historyRoutine, setHistoryRoutine] = useState<RoutineRecord | null>(null);
  const [historyOccurrences, setHistoryOccurrences] = useState<RoutineOccurrenceRecord[]>([]);

  // Undo Toast state
  const [undoToast, setUndoToast] = useState<{
    occurrenceId: string;
    routineTitle: string;
    previousStatus: RoutineOccurrenceStatus;
    previousCompletedAt: string | null;
    previousHistory: RoutineOccurrenceRecord['history'];
    expiresAt: number;
  } | null>(null);

  // Simulation & Feedback states
  const [isLoading, setIsLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatusKind>('waiting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Storage and Sync references
  const localRepoRef = useRef<IndexedDbLocalRepository | null>(null);
  const storeRef = useRef<LocalWorkspaceStore | null>(null);
  const syncEngineRef = useRef<SyncEngine | null>(null);

  // Scope tracker to clear stale visible data on account changes and ignore late results
  const activeScopeRef = useRef<{ workspaceId: string | null; userId: string | null }>({
    workspaceId,
    userId: user?.id || null,
  });

  useEffect(() => {
    activeScopeRef.current = { workspaceId, userId: user?.id || null };
    // Clear visible state on account/workspace change
    setRoutines([]);
    setOccurrences([]);
    setTasks([]);
    setEvents([]);
    setRecentItems([]);
    setWorkspaceFolders([]);
    setHomeLayout(getDefaultHomeLayout());
    setPreferencesRevision(0);
    setConflictState(null);
    setHasUnsupportedVersion(false);
    setSyncStatus('waiting');
  }, [workspaceId, user?.id]);

  // Open canonical routine from calendar / deep links (?routineId=)
  useEffect(() => {
    if (typeof window === 'undefined' || !workspaceId || routines.length === 0) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const routineId = params.get('routineId') || params.get('routine');
      if (!routineId) return;
      const found = routines.find((r) => r.id === routineId && !r.deletedAt);
      if (found) {
        setEditingRoutine(found);
        setIsEditorOpen(true);
        setLiveAnnouncement(`Opened routine: ${found.title}`);
        if (user?.id)
          void confirmTourRecordLoaded({
            accountUserId: user.id,
            workspaceId,
            entityId: found.id,
            entityType: 'routine',
          });
      }
    } catch {
      // Ignore malformed query strings
    }
  }, [workspaceId, user?.id, routines]);

  useEffect(() => {
    if (!isEditorOpen) return;
    void import('../editing/unsavedWork').then(({ setUnsavedWork }) => setUnsavedWork(true));
    return () => {
      void import('../editing/unsavedWork').then(({ setUnsavedWork }) => setUnsavedWork(false));
    };
  }, [isEditorOpen]);

  const announce = useCallback((msg: string) => {
    setLiveAnnouncement(msg);
  }, []);

  // Undo countdown timer
  useEffect(() => {
    if (!undoToast) return;
    const interval = setInterval(() => {
      if (Date.now() >= undoToast.expiresAt) {
        setUndoToast(null);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [undoToast]);

  // Load and initialize data from IndexedDB, API & Sync Engine
  const loadData = useCallback(async () => {
    if (!workspaceId) {
      setIsLoading(false);
      return;
    }

    const currentScope = { workspaceId, userId: user?.id || null };

    try {
      const namespace = { userId: user?.id || 'anonymous', workspaceId };
      if (!localRepoRef.current) {
        const opened = await openLocalWorkspace(namespace);
        storeRef.current = opened;
        localRepoRef.current = opened.repository;
      }

      const client = createWebApiClient({ csrfToken });

      const store = storeRef.current;
      if (!syncEngineRef.current && store) {
        const engine = createWorkspaceEngine(store, namespace, client);
        syncEngineRef.current = engine;

        // Subscribe to synchronization updates so arriving records appear without manual reload
        engine.onEvent((event) => {
          if (
            activeScopeRef.current.workspaceId !== currentScope.workspaceId ||
            activeScopeRef.current.userId !== currentScope.userId
          )
            return;
          if (event.type === 'state_changed') {
            setSyncStatus(toSyncBadgeStatus(event.status, store.persistent));
          }
          if (event.type === 'sync_completed' && event.changesCount > 0) {
            void loadData();
          }
        });

        await startWorkspaceEngine(engine, store);
        if (
          activeScopeRef.current.workspaceId === currentScope.workspaceId &&
          activeScopeRef.current.userId === currentScope.userId
        ) {
          setSyncStatus(toSyncBadgeStatus(engine.getOverallCloudStatus(), store.persistent));
        }
      }

      const repo = localRepoRef.current;

      // 1. Load preferences (HomeLayout and display preferences)
      try {
        const prefRes = await client.getUserPreferences().catch(() => null);
        if (
          activeScopeRef.current.workspaceId !== currentScope.workspaceId ||
          activeScopeRef.current.userId !== currentScope.userId
        ) {
          return;
        }

        if (prefRes?.data) {
          // Authoritative revision adopted independently from whether optional layout exists
          setPreferencesRevision(prefRes.data.revision);
          if (prefRes.data.preferences?.homeLayout) {
            try {
              setHomeLayout(sanitizeAndMigrateHomeLayout(prefRes.data.preferences.homeLayout));
              setHasUnsupportedVersion(false);
            } catch (err) {
              if (err instanceof UnsupportedLayoutVersionError) {
                setHasUnsupportedVersion(true);
              }
            }
          }

          if (typeof window !== 'undefined' && user?.id) {
            const pendingKey = `daynori:preferences:pending:${user.id}`;
            const rawPending = window.localStorage.getItem(pendingKey);
            if (rawPending) {
              try {
                const pending = JSON.parse(rawPending);
                void client
                  .updateUserPreferences({
                    preferences: pending.preferences,
                    expectedRevision: pending.expectedRevision ?? prefRes.data.revision,
                  })
                  .then((res) => {
                    if (res?.data) {
                      window.localStorage.removeItem(pendingKey);
                      setPreferencesRevision(res.data.revision);
                    }
                  })
                  .catch(() => {});
              } catch {
                /* ignore */
              }
            }
          }

          // First-login tour is offered by FirstLoginOnboardingGate (any route).
        } else {
          // Fall back to local repository snapshot
          const snapshot = await repo.getPreferenceSnapshot(user?.id || 'anonymous');
          if (snapshot) {
            setPreferencesRevision(snapshot.revision);
            if (snapshot.preferences?.homeLayout) {
              try {
                setHomeLayout(sanitizeAndMigrateHomeLayout(snapshot.preferences.homeLayout));
                setHasUnsupportedVersion(false);
              } catch (err) {
                if (err instanceof UnsupportedLayoutVersionError) {
                  setHasUnsupportedVersion(true);
                }
              }
            }
          }
        }
      } catch {
        // Keep default home layout on preference fetch error
      }

      // 2. Load workspace folders for Favorite Folders card
      try {
        const folderRes = await client.listFolders(workspaceId).catch(() => null);
        if (folderRes?.data) {
          if (
            activeScopeRef.current.workspaceId === currentScope.workspaceId &&
            activeScopeRef.current.userId === currentScope.userId
          ) {
            setWorkspaceFolders(folderRes.data.map((f) => ({ id: f.id, name: f.name })));
          }
        }
      } catch {
        // Non-blocking for offline
      }

      // 3. Load routines and occurrences
      const loadedRoutines = await repo.listRoutines(workspaceId);
      const loadedOccurrences = await repo.listRoutineOccurrences(
        workspaceId,
        undefined,
        yesterdayDate,
        addCalendarDays(todayDate, 7)
      );

      // Generate missing occurrences for each routine
      const updatedOccurrences = [...loadedOccurrences];
      for (const r of loadedRoutines) {
        const routineDate = getCalendarDateInTimezone(currentNow, r.timezone);
        const rule: RoutineTemplateRule = {
          id: r.id,
          workspaceId: r.workspaceId,
          folderId: r.folderId,
          title: r.title,
          details: r.details,
          frequency: r.frequency,
          weekdays: r.weekdays,
          timezone: r.timezone,
          scheduledTime: r.scheduledTime,
          activeFrom: r.activeFrom,
          activeTo: r.activeTo,
          isPaused: r.isPaused,
          isArchived: r.isArchived,
          scheduleRevision: r.scheduleRevision,
          effectiveDate: r.effectiveDate,
        };
        const applicable = selectApplicableScheduleRule([], rule, routineDate);
        const ruleTarget = {
          frequency: applicable.frequency,
          weekdays: applicable.weekdays,
          activeFrom: applicable.activeFrom,
          activeTo: applicable.activeTo,
          isPaused: r.isPaused,
          isArchived: r.isArchived,
        };

        if (!r.isPaused && !r.isArchived && isRoutineScheduledOnDate(ruleTarget, routineDate)) {
          const exists = updatedOccurrences.some(
            (o) =>
              o.routineId === r.id && o.scheduledDate === routineDate && o.status !== 'cancelled'
          );
          if (!exists) {
            const deterministicId = computeDeterministicOccurrenceId(
              workspaceId,
              r.id,
              routineDate
            );
            const plannedInstant = calculatePlannedInstant(
              routineDate,
              applicable.scheduledTime,
              applicable.timezone
            );
            const nowIso = new Date().toISOString();
            const newOcc: RoutineOccurrenceRecord = {
              id: deterministicId,
              workspaceId,
              routineId: r.id,
              scheduledDate: routineDate,
              scheduleRevision: applicable.scheduleRevision,
              plannedInstant,
              timezone: applicable.timezone,
              status: 'pending',
              completedAt: null,
              completedBy: null,
              history: [],
              serverRevision: 1,
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            await repo.upsertRoutineOccurrence(newOcc);
            updatedOccurrences.push(newOcc);
          }
        }
      }

      // 4. Load tasks
      const allTasks = await repo.listTasks(workspaceId);
      const allEvents = await repo.listCalendarEvents(workspaceId);

      // 5. Load recent items across canonical types (with privacy redaction)
      try {
        const notes = await repo.listNotes(workspaceId);
        const files = await repo.listFiles(workspaceId);
        const journalEntries = await repo.listJournalEntries(workspaceId, {
          includeDeleted: false,
        });

        const rawRecent: RecentItemEntry[] = [
          ...notes.map((n) => ({
            id: n.id,
            type: 'note' as const,
            title: n.title,
            updatedAt: n.updatedAt,
            folderId: n.folderId,
          })),
          ...allTasks.map((t) => ({
            id: t.id,
            type: 'task' as const,
            title: t.title,
            updatedAt: t.updatedAt,
            folderId: t.folderId,
          })),
          ...loadedRoutines.map((r) => ({
            id: r.id,
            type: 'routine' as const,
            title: r.title,
            updatedAt: r.updatedAt,
            folderId: r.folderId,
          })),
          ...files.map((f) => ({
            id: f.id,
            type: 'file' as const,
            title: f.fileName,
            updatedAt: f.updatedAt,
            folderId: f.folderId,
          })),
          ...journalEntries.map((j) => ({
            id: j.id,
            type: 'journal' as const,
            title: j.title || 'Journal entry',
            updatedAt: j.updatedAt,
            folderId: j.folderId,
            bodyPreview: 'redacted',
          })),
        ];

        rawRecent.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        const privacyFiltered = filterRecentItemsForPrivacy(rawRecent.slice(0, 5), {
          hideJournalSnippets: true,
        });
        setRecentItems(privacyFiltered);
      } catch {
        // Non-blocking
      }

      setRoutines(loadedRoutines);
      setOccurrences(updatedOccurrences);
      setTasks(allTasks);
      setEvents(allEvents.filter((event) => !event.isArchived));
      setIsLoading(false);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
      setIsLoading(false);
    }
  }, [workspaceId, user?.id, todayDate, yesterdayDate, viewingTimezone, currentNow]);

  // Calendar boundary rollover, resume, and timezone change listeners
  useEffect(() => {
    const checkCalendarDate = () => {
      const now = new Date();
      const currentCalDate = getCalendarDateInTimezone(now, viewingTimezone);
      if (currentCalDate !== todayDate) {
        setCurrentNow(now);
      }
      if (!savedAccountTimezone) {
        try {
          const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
          if (detectedTz !== viewingTimezone) {
            setViewingTimezone(detectedTz);
          }
        } catch {
          // ignore
        }
      }
    };

    const intervalId = setInterval(checkCalendarDate, 15000);

    const handleResume = () => {
      checkCalendarDate();
      void loadData();
    };

    window.addEventListener('focus', handleResume);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        handleResume();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [viewingTimezone, todayDate, loadData]);

  useEffect(() => {
    void loadData();
    return () => {
      if (syncEngineRef.current) {
        void syncEngineRef.current.stop();
        syncEngineRef.current = null;
      }
      if (localRepoRef.current) {
        void localRepoRef.current.close();
        localRepoRef.current = null;
        storeRef.current = null;
      }
    };
  }, [loadData]);

  useEffect(() => onWorkspaceChange(() => void loadData()), [loadData]);

  // Refresh Today layout and shortcut presentation when onboarding or replay finishes
  const prevModalRef = useRef(activeModal);
  useEffect(() => {
    if (
      (prevModalRef.current === 'onboarding' || prevModalRef.current === 'onboarding-replay') &&
      activeModal === null
    ) {
      void loadData();
    }
    prevModalRef.current = activeModal;
  }, [activeModal, loadData]);

  // Filter tasks due today vs overdue
  const tasksDueToday = useMemo(() => {
    const refDate = new Date();
    return tasks.filter(
      (t) =>
        t.deletedAt === null && isTaskDueToday({ deadline: t.deadline }, refDate, viewingTimezone)
    );
  }, [tasks, viewingTimezone]);

  const overdueTasks = useMemo(() => {
    const refDate = new Date();
    return tasks.filter(
      (t) =>
        t.deletedAt === null &&
        isTaskOverdue({ status: t.status, deadline: t.deadline }, refDate, viewingTimezone)
    );
  }, [tasks, viewingTimezone]);

  const todayEvents = useMemo(
    () =>
      events
        .map((event) => toAgendaEvent(event, viewingTimezone))
        .filter((event) => event.date <= todayDate && event.lastDate >= todayDate)
        .sort(byAgendaTime),
    [events, todayDate, viewingTimezone]
  );

  // What is coming in the next seven days, after today.
  const upcoming = useMemo<AgendaEntry[]>(() => {
    const lastDay = addCalendarDays(todayDate, 7);
    const entries: AgendaEntry[] = events
      .map((event) => toAgendaEvent(event, viewingTimezone))
      .filter((event) => event.date > todayDate);
    for (const task of tasks) {
      if (task.deletedAt !== null || task.status === 'completed' || task.status === 'cancelled')
        continue;
      if (task.deadline.type === 'none') continue;
      const timed = task.deadline.type === 'timed' ? new Date(task.deadline.timestamp) : null;
      const date = timed
        ? getCalendarDateInTimezone(timed, viewingTimezone)
        : task.deadline.type === 'date'
          ? task.deadline.date
          : '';
      if (date <= todayDate) continue;
      entries.push({
        key: `task-${task.id}`,
        title: task.title,
        href: `/plan?taskId=${task.id}`,
        icon: 'check-circle',
        date,
        lastDate: date,
        time: timed ? formatClock(timed, viewingTimezone) : null,
        sortKey: timed ? timed.toISOString() : '',
      });
    }
    return entries.filter((entry) => entry.date <= lastDay).sort(byAgendaTime);
  }, [events, tasks, todayDate, viewingTimezone]);

  // Today's paired routine items
  const todayRoutineItems = useMemo(() => {
    return routines
      .map((routine) => {
        const routineDate = getCalendarDateInTimezone(currentNow, routine.timezone);
        const rule: RoutineTemplateRule = {
          id: routine.id,
          workspaceId: routine.workspaceId,
          folderId: routine.folderId,
          title: routine.title,
          details: routine.details,
          frequency: routine.frequency,
          weekdays: routine.weekdays,
          timezone: routine.timezone,
          scheduledTime: routine.scheduledTime,
          activeFrom: routine.activeFrom,
          activeTo: routine.activeTo,
          isPaused: routine.isPaused,
          isArchived: routine.isArchived,
          scheduleRevision: routine.scheduleRevision,
          effectiveDate: routine.effectiveDate,
        };
        const applicable = selectApplicableScheduleRule([], rule, routineDate);
        const ruleTarget = {
          frequency: applicable.frequency,
          weekdays: applicable.weekdays,
          activeFrom: applicable.activeFrom,
          activeTo: applicable.activeTo,
          isPaused: routine.isPaused,
          isArchived: routine.isArchived,
        };
        const isScheduled = isRoutineScheduledOnDate(ruleTarget, routineDate);
        if (!isScheduled && !routine.isPaused) {
          return null;
        }
        const occ = occurrences.find(
          (o) =>
            o.routineId === routine.id &&
            o.scheduledDate === routineDate &&
            o.status !== 'cancelled'
        );
        return { routine, occurrence: occ || null, routineDate };
      })
      .filter(
        (
          item
        ): item is {
          routine: RoutineRecord;
          occurrence: RoutineOccurrenceRecord | null;
          routineDate: string;
        } => item !== null
      );
  }, [routines, occurrences, currentNow]);

  // Gentle progress summary
  const progress = useMemo(() => {
    const todayOccs = todayRoutineItems
      .map((item) => item.occurrence)
      .filter((o): o is RoutineOccurrenceRecord => o !== null);
    return calculateGentleProgress(todayOccs);
  }, [todayRoutineItems]);

  // Bounded History Loading
  const handleOpenHistory = async (routine: RoutineRecord) => {
    setHistoryRoutine(routine);
    if (localRepoRef.current && workspaceId) {
      const routineDate = getCalendarDateInTimezone(currentNow, routine.timezone);
      const past90 = addCalendarDays(routineDate, -90);
      const loaded = await localRepoRef.current.listRoutineOccurrences(
        workspaceId,
        routine.id,
        past90,
        routineDate
      );
      setHistoryOccurrences(loaded);
    } else {
      setHistoryOccurrences(occurrences.filter((o) => o.routineId === routine.id));
    }
  };

  // Routine Checklist Actions
  const handleCompleteOccurrence = async (occurrenceId: string) => {
    const occ = occurrences.find((o) => o.id === occurrenceId);
    if (!occ) return;
    const routine = routines.find((r) => r.id === occ.routineId);

    const prevStatus = occ.status;
    const prevCompletedAt = occ.completedAt;
    const prevHistory = [...occ.history];

    const nowIso = new Date().toISOString();
    const updatedHistory: RoutineOccurrenceRecord['history'] = [
      ...occ.history,
      {
        fromStatus: occ.status,
        toStatus: 'done' as const,
        status: 'done' as const,
        changedAt: nowIso,
        transitionedAt: nowIso,
        actorId: user?.id || null,
        reason: null,
      },
    ];

    const updated: RoutineOccurrenceRecord = {
      ...occ,
      status: 'done',
      completedAt: nowIso,
      completedBy: user?.id || null,
      history: updatedHistory,
      updatedAt: nowIso,
    };

    setOccurrences((prev) => prev.map((o) => (o.id === occurrenceId ? updated : o)));
    setHistoryOccurrences((prev) => prev.map((o) => (o.id === occurrenceId ? updated : o)));

    if (syncEngineRef.current) {
      await syncEngineRef.current.saveRoutineOccurrence(updated, 'completeOccurrence');
    } else if (localRepoRef.current) {
      await localRepoRef.current.upsertRoutineOccurrence(updated);
    }

    setUndoToast({
      occurrenceId,
      routineTitle: routine?.title || 'Routine',
      previousStatus: prevStatus,
      previousCompletedAt: prevCompletedAt,
      previousHistory: prevHistory,
      expiresAt: Date.now() + 5000,
    });

    announce(`Completed ${routine?.title || 'routine'} for today.`);
  };

  const handleSkipOccurrence = async (occurrenceId: string) => {
    const occ = occurrences.find((o) => o.id === occurrenceId);
    if (!occ) return;
    const routine = routines.find((r) => r.id === occ.routineId);

    const prevStatus = occ.status;
    const prevCompletedAt = occ.completedAt;
    const prevHistory = [...occ.history];

    const nowIso = new Date().toISOString();
    const updatedHistory: RoutineOccurrenceRecord['history'] = [
      ...occ.history,
      {
        fromStatus: occ.status,
        toStatus: 'skipped' as const,
        status: 'skipped' as const,
        changedAt: nowIso,
        transitionedAt: nowIso,
        actorId: user?.id || null,
        reason: 'User skipped occurrence',
      },
    ];

    const updated: RoutineOccurrenceRecord = {
      ...occ,
      status: 'skipped',
      completedAt: null,
      completedBy: null,
      history: updatedHistory,
      updatedAt: nowIso,
    };

    setOccurrences((prev) => prev.map((o) => (o.id === occurrenceId ? updated : o)));
    setHistoryOccurrences((prev) => prev.map((o) => (o.id === occurrenceId ? updated : o)));

    if (syncEngineRef.current) {
      await syncEngineRef.current.saveRoutineOccurrence(updated, 'skipOccurrence');
    } else if (localRepoRef.current) {
      await localRepoRef.current.upsertRoutineOccurrence(updated);
    }

    setUndoToast({
      occurrenceId,
      routineTitle: routine?.title || 'Routine',
      previousStatus: prevStatus,
      previousCompletedAt: prevCompletedAt,
      previousHistory: prevHistory,
      expiresAt: Date.now() + 5000,
    });

    announce(`Skipped ${routine?.title || 'routine'} for today.`);
  };

  const handleReopenOccurrence = async (occurrenceId: string) => {
    const occ = occurrences.find((o) => o.id === occurrenceId);
    if (!occ) return;
    const routine = routines.find((r) => r.id === occ.routineId);

    const nowIso = new Date().toISOString();
    const updatedHistory: RoutineOccurrenceRecord['history'] = [
      ...occ.history,
      {
        fromStatus: occ.status,
        toStatus: 'pending' as const,
        status: 'pending' as const,
        changedAt: nowIso,
        transitionedAt: nowIso,
        actorId: user?.id || null,
        reason: null,
      },
    ];

    const updated: RoutineOccurrenceRecord = {
      ...occ,
      status: 'pending',
      completedAt: null,
      completedBy: null,
      history: updatedHistory,
      updatedAt: nowIso,
    };

    setOccurrences((prev) => prev.map((o) => (o.id === occurrenceId ? updated : o)));
    setHistoryOccurrences((prev) => prev.map((o) => (o.id === occurrenceId ? updated : o)));

    if (syncEngineRef.current) {
      await syncEngineRef.current.saveRoutineOccurrence(updated, 'reopenOccurrence');
    } else if (localRepoRef.current) {
      await localRepoRef.current.upsertRoutineOccurrence(updated);
    }

    setUndoToast(null);
    announce(`Reopened ${routine?.title || 'routine'} for today.`);
  };

  const handleUndo = async () => {
    if (!undoToast) return;
    const occ = occurrences.find((o) => o.id === undoToast.occurrenceId);
    if (!occ) return;

    const targetStatus = undoToast.previousStatus;
    const nowIso = new Date().toISOString();
    const compensatingTransition: RoutineOccurrenceTransition = {
      fromStatus: occ.status,
      toStatus: targetStatus,
      status: targetStatus,
      previousStatus: occ.status,
      changedAt: nowIso,
      transitionedAt: nowIso,
      actorId: user?.id || null,
      reason: 'Compensating undo action',
    };

    const restored: RoutineOccurrenceRecord = {
      ...occ,
      status: targetStatus,
      completedAt: targetStatus === 'done' ? undoToast.previousCompletedAt || nowIso : null,
      completedBy: targetStatus === 'done' ? user?.id || null : null,
      history: [...occ.history, compensatingTransition],
      updatedAt: nowIso,
    };

    setOccurrences((prev) => prev.map((o) => (o.id === undoToast.occurrenceId ? restored : o)));
    setHistoryOccurrences((prev) =>
      prev.map((o) => (o.id === undoToast.occurrenceId ? restored : o))
    );

    if (syncEngineRef.current) {
      const command =
        restored.status === 'done'
          ? 'completeOccurrence'
          : restored.status === 'skipped'
            ? 'skipOccurrence'
            : 'reopenOccurrence';
      await syncEngineRef.current.saveRoutineOccurrence(restored, command);
    } else if (localRepoRef.current) {
      await localRepoRef.current.upsertRoutineOccurrence(restored);
    }

    setUndoToast(null);
    announce(`Undid change for ${undoToast.routineTitle}.`);
  };

  const handleTogglePauseRoutine = async (routineId: string) => {
    const routine = routines.find((r) => r.id === routineId);
    if (!routine) return;

    const newPaused = !routine.isPaused;
    const updated: RoutineRecord = {
      ...routine,
      isPaused: newPaused,
      updatedAt: new Date().toISOString(),
    };

    setRoutines((prev) => prev.map((r) => (r.id === routineId ? updated : r)));

    if (syncEngineRef.current) {
      await syncEngineRef.current.saveRoutine(
        updated,
        newPaused ? 'pauseRoutine' : 'resumeRoutine'
      );
    } else if (localRepoRef.current) {
      await localRepoRef.current.upsertRoutine(updated);
    }

    announce(newPaused ? `Paused ${routine.title}.` : `Resumed ${routine.title}.`);
  };

  const handleSaveRoutine = async (formData: {
    id?: string;
    title: string;
    details: string | null;
    frequency: RoutineFrequency;
    weekdays: Weekday[];
    timezone: string;
    scheduledTime: string | null;
    activeFrom: string;
    activeTo: string | null;
    effectiveDate: string;
    isPaused: boolean;
  }) => {
    if (!workspaceId) return;
    const nowIso = new Date().toISOString();

    if (formData.id) {
      const existing = routines.find((r) => r.id === formData.id);
      if (!existing) return;

      const scheduleChanged =
        existing.frequency !== formData.frequency ||
        JSON.stringify(existing.weekdays) !== JSON.stringify(formData.weekdays) ||
        existing.timezone !== formData.timezone ||
        existing.scheduledTime !== formData.scheduledTime ||
        existing.activeFrom !== formData.activeFrom ||
        existing.activeTo !== formData.activeTo;

      const newScheduleRevision = scheduleChanged
        ? existing.scheduleRevision + 1
        : existing.scheduleRevision;

      const updated: RoutineRecord = {
        ...existing,
        title: formData.title,
        details: formData.details,
        frequency: formData.frequency,
        weekdays: formData.weekdays,
        timezone: formData.timezone,
        scheduledTime: formData.scheduledTime,
        activeFrom: formData.activeFrom,
        activeTo: formData.activeTo,
        effectiveDate: formData.effectiveDate,
        isPaused: formData.isPaused,
        scheduleRevision: newScheduleRevision,
        updatedAt: nowIso,
      };

      const domainOccurrences = occurrences.map((o) => ({
        ...o,
        revision: o.serverRevision,
      }));
      const { retained, modifiedOccurrences, cancelledOccurrences } =
        reconcileOccurrencesOnScheduleChange(domainOccurrences, updated, formData.effectiveDate);

      const reconciledOccurrences: RoutineOccurrenceRecord[] = [
        ...retained.map((o) => ({
          id: o.id,
          workspaceId: o.workspaceId,
          routineId: o.routineId,
          scheduledDate: o.scheduledDate,
          scheduleRevision: o.scheduleRevision,
          plannedInstant: o.plannedInstant,
          timezone: o.timezone,
          status: o.status,
          completedAt: o.completedAt,
          completedBy: o.completedBy,
          history: o.history,
          serverRevision: o.serverRevision,
          createdAt: o.createdAt,
          updatedAt: o.updatedAt,
        })),
        ...modifiedOccurrences.map((o) => ({
          id: o.id,
          workspaceId: o.workspaceId,
          routineId: o.routineId,
          scheduledDate: o.scheduledDate,
          scheduleRevision: o.scheduleRevision,
          plannedInstant: o.plannedInstant,
          timezone: o.timezone,
          status: o.status,
          completedAt: o.completedAt,
          completedBy: o.completedBy,
          history: o.history,
          serverRevision: o.serverRevision,
          createdAt: o.createdAt,
          updatedAt: o.updatedAt,
        })),
        ...cancelledOccurrences.map((o) => ({
          id: o.id,
          workspaceId: o.workspaceId,
          routineId: o.routineId,
          scheduledDate: o.scheduledDate,
          scheduleRevision: o.scheduleRevision,
          plannedInstant: o.plannedInstant,
          timezone: o.timezone,
          status: o.status,
          completedAt: o.completedAt,
          completedBy: o.completedBy,
          history: o.history,
          serverRevision: o.serverRevision,
          createdAt: o.createdAt,
          updatedAt: o.updatedAt,
        })),
      ];

      setRoutines((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setOccurrences(reconciledOccurrences);

      if (localRepoRef.current) {
        for (const o of reconciledOccurrences) {
          await localRepoRef.current.upsertRoutineOccurrence(o);
        }
      }

      if (syncEngineRef.current) {
        await syncEngineRef.current.saveRoutine(updated, 'updateRoutine');
      } else if (localRepoRef.current) {
        await localRepoRef.current.upsertRoutine(updated);
      }

      announce(`Updated routine "${updated.title}".`);
    } else {
      const newId = tour?.getPracticeCreationId('routine') ?? crypto.randomUUID();
      const newRoutine: RoutineRecord = {
        id: newId,
        workspaceId,
        folderId: null,
        title: formData.title,
        details: formData.details,
        frequency: formData.frequency,
        weekdays: formData.weekdays,
        timezone: formData.timezone,
        scheduledTime: formData.scheduledTime,
        activeFrom: formData.activeFrom,
        activeTo: formData.activeTo,
        effectiveDate: formData.effectiveDate,
        isPaused: formData.isPaused,
        isArchived: false,
        isPinned: false,
        scheduleRevision: 1,
        serverRevision: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null,
      };

      const routineDate = getCalendarDateInTimezone(currentNow, newRoutine.timezone);
      const newOccs: RoutineOccurrenceRecord[] = [];
      if (isRoutineScheduledOnDate(newRoutine, routineDate)) {
        const occId = computeDeterministicOccurrenceId(workspaceId, newId, routineDate);
        const plannedInstant = calculatePlannedInstant(
          routineDate,
          newRoutine.scheduledTime,
          newRoutine.timezone
        );
        const occ: RoutineOccurrenceRecord = {
          id: occId,
          workspaceId,
          routineId: newId,
          scheduledDate: routineDate,
          scheduleRevision: 1,
          plannedInstant,
          timezone: newRoutine.timezone,
          status: 'pending',
          completedAt: null,
          completedBy: null,
          history: [],
          serverRevision: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        newOccs.push(occ);
      }

      setRoutines((prev) => [...prev, newRoutine]);
      setOccurrences((prev) => [...prev, ...newOccs]);

      if (localRepoRef.current) {
        for (const o of newOccs) {
          await localRepoRef.current.upsertRoutineOccurrence(o);
        }
      }

      if (syncEngineRef.current) {
        await syncEngineRef.current.saveRoutine(newRoutine, 'createRoutine');
      } else if (localRepoRef.current) {
        await localRepoRef.current.upsertRoutine(newRoutine);
      }

      announce(`Created new routine "${newRoutine.title}".`);
    }
  };

  // Toggle tasks (strictly separate from routines)
  const toggleTask = async (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || !workspaceId) return;

    const newStatus = task.status === 'completed' ? 'todo' : 'completed';
    const nowIso = new Date().toISOString();
    const updated: TaskRecord = {
      ...task,
      status: newStatus,
      completedAt: newStatus === 'completed' ? nowIso : null,
      updatedAt: nowIso,
    };

    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));

    if (syncEngineRef.current) {
      const itemHeader: ItemHeaderRecord = {
        id: task.id,
        workspaceId,
        folderId: task.folderId,
        name: task.title,
        kind: 'task',
        rank: '00001000',
        securityScope: 'standard',
        isArchived: false,
        isPinned: false,
        serverRevision: task.serverRevision,
        createdAt: task.createdAt,
        updatedAt: nowIso,
        deletedAt: null,
      };
      await syncEngineRef.current.saveItem(
        itemHeader,
        undefined,
        newStatus === 'completed' ? 'completeTask' : 'reopenTask',
        {
          payload: { status: newStatus, completedAt: updated.completedAt },
        }
      );
    } else if (localRepoRef.current) {
      await localRepoRef.current.upsertTask(updated);
    }

    announce(
      newStatus === 'completed'
        ? `Completed task "${task.title}".`
        : `Reopened task "${task.title}".`
    );
  };

  // Phase 30: Personalization Handlers
  const handleToggleWidget = (id: HomeWidgetId) => {
    setHomeLayout((prev) => {
      const updated = {
        ...prev,
        widgets: prev.widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)),
      };
      announce(`Toggled visibility for ${DEFAULT_WIDGET_LABELS[id]}.`);
      return updated;
    });
  };

  const handleMoveWidget = (id: HomeWidgetId, direction: 'up' | 'down') => {
    setHomeLayout((prev) => {
      const reordered = reorderWidgets(prev.widgets, id, direction);
      const newIdx = reordered.find((w) => w.id === id)?.order ?? 0;
      announce(`Moved ${DEFAULT_WIDGET_LABELS[id]} ${direction} to position ${newIdx + 1}.`);
      return { ...prev, widgets: reordered };
    });
  };

  const handleLabelChange = (id: HomeWidgetId, label: string) => {
    const validated = validateCustomLabel(label);
    setHomeLayout((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => (w.id === id ? { ...w, customLabel: validated } : w)),
    }));
  };

  const handleToggleFavoriteFolder = (folderId: string) => {
    setHomeLayout((prev) => {
      const exists = prev.favoriteFolderIds.includes(folderId);
      const updated = exists
        ? prev.favoriteFolderIds.filter((id) => id !== folderId)
        : [...prev.favoriteFolderIds, folderId];
      return { ...prev, favoriteFolderIds: updated };
    });
  };

  const handleDensityChange = (density: 'comfortable' | 'compact') => {
    setHomeLayout((prev) => ({ ...prev, density }));
    announce(`Density changed to ${density}.`);
  };

  // Module Shortcuts Handlers
  const handleToggleShortcut = (id: ModuleShortcutId) => {
    setHomeLayout((prev) => {
      const updated = {
        ...prev,
        moduleShortcuts: prev.moduleShortcuts.map((s) =>
          s.id === id ? { ...s, visible: !s.visible } : s
        ),
      };
      announce(`Toggled shortcut visibility for ${DEFAULT_MODULE_LABELS[id] || id}.`);
      return updated;
    });
  };

  const handleShortcutLabelChange = (id: ModuleShortcutId, label: string) => {
    const validated = validateCustomLabel(label);
    setHomeLayout((prev) => ({
      ...prev,
      moduleShortcuts: prev.moduleShortcuts.map((s) =>
        s.id === id ? { ...s, customLabel: validated } : s
      ),
    }));
  };

  const handleMoveShortcut = (id: ModuleShortcutId, direction: 'up' | 'down') => {
    setHomeLayout((prev) => {
      const reordered = reorderModuleShortcuts(prev.moduleShortcuts, id, direction);
      announce(`Moved shortcut ${DEFAULT_MODULE_LABELS[id] || id} ${direction}.`);
      return { ...prev, moduleShortcuts: reordered };
    });
  };

  const handleRestoreDefaults = () => {
    const defaults = getDefaultHomeLayout();
    setHomeLayout(defaults);
    announce(
      'Restored default home layout and module shortcuts. Personal content, notes, routines, and tasks remain intact.'
    );
  };

  const handleSavePreferences = async (forceOverwriteRevision?: number) => {
    if (!workspaceId) return;
    setIsSavingLayout(true);
    setSaveSuccessMessage(null);
    setErrorMessage(null);

    const targetRevision =
      forceOverwriteRevision !== undefined ? forceOverwriteRevision : preferencesRevision;

    try {
      const client = createWebApiClient({ csrfToken });

      const res = await client.updateUserPreferences({
        preferences: {
          homeLayout,
          compactMode: homeLayout.density === 'compact',
          theme: themePreference,
        },
        expectedRevision: targetRevision,
      });

      if (res.data) {
        setPreferencesRevision(res.data.revision);
        setConflictState(null);

        // Preserve full preference snapshot locally
        if (localRepoRef.current) {
          const existingSnapshot = await localRepoRef.current.getPreferenceSnapshot(
            user?.id || 'anonymous'
          );
          const mergedPreferences = {
            ...existingSnapshot?.preferences,
            homeLayout,
            compactMode: homeLayout.density === 'compact',
            theme: themePreference,
          };
          await localRepoRef.current.savePreferenceSnapshot({
            userId: user?.id || 'anonymous',
            preferences: mergedPreferences,
            schemaVersion: 1,
            revision: res.data.revision,
            updatedAt: new Date().toISOString(),
          });
        }

        setSaveSuccessMessage('Home customization saved successfully.');
        announce('Home customization saved successfully.');
        setIsCustomizing(false);
      }
    } catch (err: unknown) {
      const isConflict =
        (err instanceof ApiClientError && err.statusCode === 409) ||
        (err instanceof Error &&
          (err.message.includes('conflict') ||
            err.message.includes('revision') ||
            err.message.includes('409')));

      if (isConflict) {
        try {
          const client = createWebApiClient({ csrfToken });
          const latest = await client.getUserPreferences();
          if (latest.data) {
            setConflictState({
              serverRevision: latest.data.revision,
              serverLayout: latest.data.preferences?.homeLayout
                ? sanitizeAndMigrateHomeLayout(latest.data.preferences.homeLayout, {
                    allowUnsupportedVersion: true,
                  })
                : getDefaultHomeLayout(),
            });
          }
        } catch {
          // ignore error fetching latest
        }
        setErrorMessage(
          'Preference conflict: settings were modified on another device. You can keep your unsaved edits or discard them to load latest settings.'
        );
      } else {
        setErrorMessage(
          `Failed to save preferences: ${err instanceof Error ? err.message : String(err)}`
        );
      }
      announce('Failed to save layout preferences.');
    } finally {
      setIsSavingLayout(false);
    }
  };

  const handleKeepMyEdits = () => {
    if (!conflictState) return;
    const newRev = conflictState.serverRevision;
    setPreferencesRevision(newRev);
    void handleSavePreferences(newRev);
  };

  const handleDiscardAndReload = () => {
    if (!conflictState) return;
    setHomeLayout(conflictState.serverLayout);
    setPreferencesRevision(conflictState.serverRevision);
    setConflictState(null);
    setErrorMessage(null);
    announce('Loaded latest preferences from cloud.');
  };

  const visibleWidgets = useMemo(() => {
    return [...homeLayout.widgets].filter((w) => w.visible).sort((a, b) => a.order - b.order);
  }, [homeLayout.widgets]);

  const visibleShortcuts = useMemo(() => {
    return [...homeLayout.moduleShortcuts]
      .filter((s) => s.visible && !['today', 'plan', 'library', 'journal'].includes(s.id))
      .sort((a, b) => a.order - b.order);
  }, [homeLayout.moduleShortcuts]);

  const shownSyncStatus: SyncStatusKind =
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : syncStatus;
  const cardPadding = homeLayout.density === 'compact' ? spacing.sm : spacing.base;

  const sky = skyFor(
    Number(currentNow.toLocaleTimeString('en-GB', { hour: '2-digit', timeZone: viewingTimezone }))
  );

  return (
    <div className="daynori-page">
      {/* Live Region for Screen Reader Announcements */}
      <div
        id={liveRegionId}
        role="status"
        aria-live="polite"
        style={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          padding: 0,
          margin: '-1px',
          overflow: 'hidden',
          clip: 'rect(0, 0, 0, 0)',
          whiteSpace: 'nowrap',
          border: 0,
        }}
      >
        {liveAnnouncement}
      </div>

      {/* Header and Welcome */}
      <section aria-label="Today summary" className="dn-sky" data-hour={sky.hour}>
        <span className="dn-sky-orb" aria-hidden="true" />
        <div className="dn-page-head">
          <div>
            <p>
              {currentNow.toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                timeZone: viewingTimezone,
              })}
            </p>
            <h1 id="today-heading">{sky.greeting}</h1>
          </div>
          {user && workspaceId ? (
            <button
              type="button"
              id="customize-today-btn"
              className="dn-icon-button"
              onClick={() => setIsCustomizing(true)}
              aria-label="Customize Today"
            >
              <Icon name="sliders" size={20} />
            </button>
          ) : null}
        </div>
        {/* Sync is only worth space here when something still needs to happen. */}
        {user && workspaceId && !isLoading && shownSyncStatus !== 'synced' ? (
          <div>
            <SyncStatusBadge status={shownSyncStatus} themeMode={themeMode} />
          </div>
        ) : null}
        <NoriComposer placeholder="What’s on your mind?" onSend={(text) => nori.open(text)} />
      </section>

      {/* Success Notification */}
      {saveSuccessMessage && (
        <div style={{ marginBottom: `${spacing.base}px` }}>
          <Feedback
            severity="success"
            title="Saved"
            message={saveSuccessMessage}
            themeMode={themeMode}
            onDismiss={() => setSaveSuccessMessage(null)}
          />
        </div>
      )}

      {/* Unsupported Newer Version Warning */}
      {hasUnsupportedVersion && (
        <div style={{ marginBottom: `${spacing.base}px` }}>
          <Feedback
            severity="warning"
            title="Newer Layout Version Detected"
            message="Your layout was created or modified by a newer version of Daynori. To prevent data loss, changes cannot be saved until you update your application."
            themeMode={themeMode}
          />
        </div>
      )}

      {/* Conflict Resolution Banner */}
      {conflictState && (
        <div
          style={{
            marginBottom: `${spacing.base}px`,
            padding: `${spacing.base}px`,
            borderRadius: `${radii.card}px`,
            backgroundColor: palette.surfaceRaised,
            border: `1px solid ${palette.status.warning || palette.border.subtle}`,
            display: 'flex',
            flexDirection: 'column',
            gap: `${spacing.sm}px`,
          }}
        >
          <div style={{ fontWeight: 700, color: palette.text.primary, fontSize: '14px' }}>
            <Icon name="warning" /> Layout Conflict Detected
          </div>
          <div style={{ fontSize: '13px', color: palette.text.secondary }}>
            Your settings were modified on another device (revision {conflictState.serverRevision}).
            Your unsaved local edits are currently preserved in this view.
          </div>
          <div style={{ display: 'flex', gap: `${spacing.xs}px`, flexWrap: 'wrap' }}>
            <Button
              id="keep-my-edits-btn"
              variant="primary"
              size="compact"
              themeMode={themeMode}
              onClick={handleKeepMyEdits}
            >
              Keep My Edits & Overwrite
            </Button>
            <Button
              id="discard-reload-btn"
              variant="secondary"
              size="compact"
              themeMode={themeMode}
              onClick={handleDiscardAndReload}
            >
              Discard & Load Latest
            </Button>
          </div>
        </div>
      )}

      {/* Module Shortcuts Navigation Bar */}
      {visibleShortcuts.length > 0 && (
        <nav
          aria-label="Quick Navigation Shortcuts"
          style={{
            display: 'flex',
            gap: `${spacing.xs}px`,
            flexWrap: 'wrap',
            marginBottom: `${spacing.lg}px`,
          }}
        >
          {visibleShortcuts.map((shortcut) => {
            const label = shortcut.customLabel || DEFAULT_MODULE_LABELS[shortcut.id] || shortcut.id;
            const href = MODULE_SHORTCUT_HREFS[shortcut.id] || '/';
            return (
              <Link
                key={shortcut.id}
                href={href}
                id={`shortcut-${shortcut.id}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '5px 12px',
                  borderRadius: `${radii.pill}px`,
                  backgroundColor: palette.surfaceRaised,
                  border: '1px solid transparent',
                  color: palette.text.primary,
                  fontSize: '13px',
                  fontWeight: 500,
                  textDecoration: 'none',
                  maxWidth: '100%',
                  minWidth: 0,
                  transition: 'background-color 140ms ease, border-color 140ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = palette.border.subtle;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'transparent';
                }}
              >
                <span>
                  <Icon name={MODULE_SHORTCUT_ICONS[shortcut.id]} />
                </span>
                <span className="daynori-break">{label}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {/* Error / Retry Banner */}
      {errorMessage && (
        <div style={{ marginBottom: `${spacing.base}px` }}>
          <Feedback
            severity="danger"
            title="Notification"
            message={errorMessage}
            themeMode={themeMode}
            onDismiss={() => setErrorMessage(null)}
          />
          <div style={{ marginTop: `${spacing.xs}px` }}>
            <Button
              id="retry-state-btn"
              variant="secondary"
              size="compact"
              themeMode={themeMode}
              onClick={() => {
                setErrorMessage(null);
                void loadData();
              }}
            >
              Retry
            </Button>
          </div>
        </div>
      )}

      {/* Undo Toast */}
      {undoToast && (
        <div
          role="alert"
          style={{
            marginBottom: `${spacing.base}px`,
            padding: `${spacing.sm}px ${spacing.base}px`,
            backgroundColor: palette.surfaceRaised,
            borderRadius: `${radii.card}px`,
            border: `1px solid ${palette.action.primary}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: '13px', color: palette.text.primary, fontWeight: 500 }}>
            Updated {undoToast.routineTitle}.
          </span>
          <button
            type="button"
            id="undo-routine-btn"
            onClick={handleUndo}
            style={{
              background: 'none',
              border: 'none',
              color: palette.action.primary,
              fontWeight: 700,
              cursor: 'pointer',
              padding: '4px 8px',
            }}
          >
            Undo
          </button>
        </div>
      )}

      {/* Loading Indicator */}
      {isLoading ? (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: `${spacing.xxl}px`,
            backgroundColor: palette.surface,
            borderRadius: `${radii.card}px`,
            border: `1px solid ${palette.border.subtle}`,
            color: palette.text.secondary,
            gap: `${spacing.md}px`,
          }}
        >
          <div
            style={{
              width: '28px',
              height: '28px',
              border: `3px solid ${palette.border.subtle}`,
              borderTopColor: palette.action.primary,
              borderRadius: '50%',
              animation: 'daynori-spin 0.8s linear infinite',
            }}
          />
          <span className="daynori-break" style={{ textAlign: 'center', maxWidth: '100%' }}>
            Updating Today…
          </span>
        </div>
      ) : visibleWidgets.length === 0 ? (
        <EmptyState
          id="today-empty-state"
          title="All cards hidden"
          description="You have hidden all cards on your Today home. Customize your home to enable cards."
          actionLabel="Customize Home"
          onAction={() => setIsCustomizing(true)}
          themeMode={themeMode}
          icon={<Icon name="sun" size={32} />}
        />
      ) : (
        /* Render Customizable Cards in Configured Order */
        <div className="dn-sections" data-density={homeLayout.density}>
          <ul className="dn-places" aria-label="Shortcuts">
            {PLACES.map((place) => (
              <li key={place.href}>
                <Link href={place.href}>
                  <span className={`dn-tone-chip dn-tone-${place.tone}`}>
                    <Icon name={place.icon} size={24} />
                  </span>
                  {place.label}
                </Link>
              </li>
            ))}
          </ul>
          {visibleWidgets.map((widget) => {
            const cardTitle = widget.customLabel || DEFAULT_WIDGET_LABELS[widget.id];

            // 1. What is on today: events first, then tasks
            if (widget.id === 'tasks') {
              const doneCount = tasksDueToday.filter((t) => t.status === 'completed').length;
              const isClear =
                tasksDueToday.length === 0 && overdueTasks.length === 0 && todayEvents.length === 0;
              return (
                <section
                  key={widget.id}
                  className="dn-section"
                  aria-labelledby="tasks-card-heading"
                >
                  <div className="dn-section-head">
                    <h2 id="tasks-card-heading">{cardTitle}</h2>
                    {tasksDueToday.length > 0 ? (
                      <span>
                        {doneCount} of {tasksDueToday.length} done
                      </span>
                    ) : null}
                  </div>
                  {isClear ? (
                    <p className="dn-empty">Nothing planned yet. Tell Nori what’s coming up.</p>
                  ) : (
                    <div className="dn-surface">
                      {todayEvents.length > 0 ? <AgendaList entries={todayEvents} /> : null}
                      {tasksDueToday.length > 0 ? (
                        <ul className="dn-list" aria-label="Tasks due today">
                          {tasksDueToday.map((task) => (
                            <TaskCheckRow
                              key={task.id}
                              task={task}
                              timezone={viewingTimezone}
                              onToggle={toggleTask}
                            />
                          ))}
                        </ul>
                      ) : null}
                      {overdueTasks.length > 0 ? (
                        <>
                          <button
                            type="button"
                            id="toggle-overdue-btn"
                            className="dn-row dn-row-button"
                            onClick={() => setIsOverdueExpanded((v) => !v)}
                            aria-expanded={isOverdueExpanded}
                          >
                            <Icon
                              name={isOverdueExpanded ? 'chevron-down' : 'chevron-right'}
                              size={20}
                            />
                            <span className="dn-row-title">
                              {overdueTasks.length} overdue task
                              {overdueTasks.length === 1 ? '' : 's'}
                            </span>
                          </button>
                          {isOverdueExpanded ? (
                            <ul className="dn-list" aria-label="Overdue tasks">
                              {overdueTasks.map((task) => (
                                <TaskCheckRow
                                  key={task.id}
                                  task={task}
                                  timezone={viewingTimezone}
                                  overdue
                                  onToggle={toggleTask}
                                />
                              ))}
                            </ul>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  )}
                </section>
              );
            }

            // 2. Routines, shown once there is at least one
            if (widget.id === 'routines') {
              if (todayRoutineItems.length === 0) return null;
              return (
                <section
                  key={widget.id}
                  className="dn-section"
                  aria-labelledby="routines-card-heading"
                >
                  <div className="dn-section-head">
                    <h2 id="routines-card-heading">{cardTitle}</h2>
                    <span>
                      {progress.completedCount} of {progress.totalScheduled} done
                    </span>
                  </div>
                  <div className="dn-surface" role="list" aria-label="Today's routines checklist">
                    {todayRoutineItems.map(({ routine, occurrence, routineDate }) => (
                      <RoutineRow
                        key={routine.id}
                        routine={{
                          id: routine.id,
                          title: routine.title,
                          details: routine.details,
                          frequency: routine.frequency,
                          weekdays: routine.weekdays,
                          timezone: routine.timezone,
                          scheduledTime: routine.scheduledTime,
                          isPaused: routine.isPaused,
                          isArchived: routine.isArchived,
                        }}
                        occurrence={occurrence}
                        viewingDate={routineDate}
                        themeMode={themeMode}
                        onComplete={handleCompleteOccurrence}
                        onSkip={handleSkipOccurrence}
                        onReopen={handleReopenOccurrence}
                        onEdit={(id) => {
                          const r = routines.find((item) => item.id === id);
                          if (r) {
                            setEditingRoutine(r);
                            setIsEditorOpen(true);
                            void tour?.captureEvidence(r.id)({
                              type: 'entity_opened',
                              entityId: r.id,
                              entityType: 'routine',
                              recordLoaded: true,
                            });
                          }
                        }}
                        onViewHistory={(id) => {
                          const r = routines.find((item) => item.id === id);
                          if (r) {
                            void handleOpenHistory(r);
                          }
                        }}
                        onTogglePause={handleTogglePauseRoutine}
                      />
                    ))}
                  </div>
                </section>
              );
            }

            // 3. The next seven days
            if (widget.id === 'upcoming_summary') {
              if (upcoming.length === 0) return null;
              return (
                <section
                  key={widget.id}
                  className="dn-section"
                  aria-labelledby="upcoming-card-heading"
                >
                  <div className="dn-section-head">
                    <h2 id="upcoming-card-heading">{cardTitle}</h2>
                    <Link href="/plan/calendar">Calendar</Link>
                  </div>
                  <div className="dn-surface">
                    <AgendaList entries={upcoming.slice(0, 6)} today={todayDate} />
                  </div>
                </section>
              );
            }

            // 4. Quick Capture Card
            if (widget.id === 'quick_capture') {
              return (
                <Card key={widget.id} variant="calm" themeMode={themeMode} style={{ padding: 0 }}>
                  <div style={{ padding: `${cardPadding}px` }}>
                    <h2
                      id="quick-capture-heading"
                      style={{
                        margin: 0,
                        fontSize: `${typography.webScale.sectionHeading}px`,
                        color: palette.text.primary,
                        fontWeight: 700,
                        marginBottom: `${spacing.xs}px`,
                      }}
                    >
                      {cardTitle}
                    </h2>
                    <span style={{ fontSize: '12px', color: palette.text.secondary }}>
                      Quickly capture ideas and items directly into your inbox
                    </span>

                    <div
                      style={{
                        display: 'flex',
                        gap: `${spacing.xs}px`,
                        marginTop: `${spacing.sm}px`,
                        flexWrap: 'wrap',
                      }}
                    >
                      <Link
                        href="/plan?create=task"
                        id="quick-capture-task"
                        style={{
                          padding: '6px 14px',
                          borderRadius: `${radii.pill}px`,
                          backgroundColor: palette.surfaceRaised,
                          border: '1px solid transparent',
                          color: palette.text.primary,
                          fontSize: '13px',
                          fontWeight: 500,
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          transition: 'background-color 140ms ease, border-color 140ms ease',
                        }}
                      >
                        <span style={{ color: palette.action.primary }}>
                          <Icon name="check" size={16} />
                        </span>{' '}
                        New Task
                      </Link>

                      <Link
                        href="/library?create=note"
                        id="quick-capture-note"
                        style={{
                          padding: '6px 14px',
                          borderRadius: `${radii.pill}px`,
                          backgroundColor: palette.surfaceRaised,
                          border: '1px solid transparent',
                          color: palette.text.primary,
                          fontSize: '13px',
                          fontWeight: 500,
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          transition: 'background-color 140ms ease, border-color 140ms ease',
                        }}
                      >
                        <span style={{ color: palette.action.primary }}>
                          <Icon name="note" size={16} />
                        </span>{' '}
                        New Note
                      </Link>

                      <button
                        type="button"
                        id="quick-capture-routine"
                        onClick={() => {
                          setEditingRoutine(null);
                          setIsEditorOpen(true);
                        }}
                        style={{
                          padding: '6px 14px',
                          borderRadius: `${radii.pill}px`,
                          backgroundColor: palette.surfaceRaised,
                          border: '1px solid transparent',
                          color: palette.text.primary,
                          fontSize: '13px',
                          fontWeight: 500,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          transition: 'background-color 140ms ease, border-color 140ms ease',
                        }}
                      >
                        <span style={{ color: palette.action.primary }}>
                          <Icon name="repeat" size={16} />
                        </span>{' '}
                        Routine
                      </button>

                      <Link
                        href="/journal"
                        id="quick-capture-journal"
                        style={{
                          padding: '6px 14px',
                          borderRadius: `${radii.pill}px`,
                          backgroundColor: palette.surfaceRaised,
                          border: '1px solid transparent',
                          color: palette.text.primary,
                          fontSize: '13px',
                          fontWeight: 500,
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          transition: 'background-color 140ms ease, border-color 140ms ease',
                        }}
                      >
                        <span style={{ color: palette.action.primary }}>
                          <Icon name="journal" size={16} />
                        </span>{' '}
                        Write Journal
                      </Link>

                      <Link
                        href="/library"
                        id="quick-capture-file"
                        style={{
                          padding: '6px 14px',
                          borderRadius: `${radii.pill}px`,
                          backgroundColor: palette.surfaceRaised,
                          border: '1px solid transparent',
                          color: palette.text.primary,
                          fontSize: '13px',
                          fontWeight: 500,
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          transition: 'background-color 140ms ease, border-color 140ms ease',
                        }}
                      >
                        <span style={{ color: palette.action.primary }}>
                          <Icon name="folder" size={16} />
                        </span>{' '}
                        Upload File
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            }

            // 5. Journal (never a body preview)
            if (widget.id === 'journal_prompt') {
              return (
                <Link
                  key={widget.id}
                  href="/journal"
                  id="write-journal-today-btn"
                  className="dn-row dn-surface"
                >
                  <Icon name="book" size={20} color="var(--dn-action)" />
                  <span className="dn-row-title">Write in your journal</span>
                  <Icon name="chevron-right" size={18} />
                </Link>
              );
            }

            // 6. Recently updated
            if (widget.id === 'recent_items') {
              if (recentItems.length === 0) return null;
              return (
                <section
                  key={widget.id}
                  className="dn-section"
                  aria-labelledby="recent-items-heading"
                >
                  <div className="dn-section-head">
                    <h2 id="recent-items-heading">{cardTitle}</h2>
                  </div>
                  <ul className="dn-surface dn-list" aria-label="Recent items">
                    {recentItems.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={getRecentItemHref(item)}
                          id={`recent-item-${item.id}`}
                          className="dn-row"
                        >
                          <span className="dn-row-title">{item.title}</span>
                          <span className="dn-row-meta">
                            {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            }

            // 7. Favorite folders
            if (widget.id === 'favorite_folders') {
              const activeFavs = workspaceFolders.filter((f) =>
                homeLayout.favoriteFolderIds.includes(f.id)
              );
              if (activeFavs.length === 0) return null;
              return (
                <section
                  key={widget.id}
                  className="dn-section"
                  aria-labelledby="favorite-folders-heading"
                >
                  <div className="dn-section-head">
                    <h2 id="favorite-folders-heading">{cardTitle}</h2>
                    <Link href="/library">Library</Link>
                  </div>
                  <ul className="dn-surface dn-list">
                    {activeFavs.map((f) => (
                      <li key={f.id}>
                        <Link href={`/library?folderId=${f.id}`} className="dn-row">
                          <Icon name="folder" size={20} color="var(--dn-action)" />
                          <span className="dn-row-title">{f.name}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            }

            return null;
          })}
        </div>
      )}

      {/* Routine Detail Editor Modal */}
      {isEditorOpen && (
        <RoutineDetailEditor
          isOpen={isEditorOpen}
          onClose={() => {
            void import('../editing/unsavedWork').then(({ setUnsavedWork }) =>
              setUnsavedWork(false)
            );
            setIsEditorOpen(false);
            setEditingRoutine(null);
          }}
          onSave={async (data) => {
            await handleSaveRoutine(data);
            const { setUnsavedWork } = await import('../editing/unsavedWork');
            setUnsavedWork(false);
          }}
          initialRoutine={
            editingRoutine
              ? {
                  id: editingRoutine.id,
                  title: editingRoutine.title,
                  details: editingRoutine.details,
                  frequency: editingRoutine.frequency,
                  weekdays: editingRoutine.weekdays,
                  timezone: editingRoutine.timezone,
                  scheduledTime: editingRoutine.scheduledTime,
                  activeFrom: editingRoutine.activeFrom,
                  activeTo: editingRoutine.activeTo,
                  effectiveDate: editingRoutine.effectiveDate ?? todayDate,
                  isPaused: editingRoutine.isPaused,
                }
              : undefined
          }
          defaultTimezone={viewingTimezone}
          todayDate={todayDate}
          themeMode={themeMode}
        />
      )}

      {/* Routine History Modal */}
      {historyRoutine && (
        <RoutineHistoryViewer
          isOpen={Boolean(historyRoutine)}
          onClose={() => setHistoryRoutine(null)}
          routineTitle={historyRoutine.title}
          occurrences={historyOccurrences.map((o) => ({
            id: o.id,
            routineId: o.routineId,
            scheduledDate: o.scheduledDate,
            scheduleRevision: o.scheduleRevision,
            plannedInstant: o.plannedInstant,
            timezone: o.timezone,
            status: o.status,
            completedAt: o.completedAt,
            completedBy: o.completedBy,
            history: o.history,
          }))}
          themeMode={themeMode}
        />
      )}

      {/* Phase 30: Customize Today Modal */}
      {isCustomizing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="customization-modal-title"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: `${spacing.base}px`,
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: palette.surface,
              borderRadius: `${radii.card}px`,
              border: `1px solid ${palette.border.subtle}`,
              maxWidth: '600px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: `${spacing.lg}px`,
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              gap: `${spacing.base}px`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2
                id="customization-modal-title"
                style={{
                  margin: 0,
                  fontSize: `${typography.webScale.sectionHeading}px`,
                  color: palette.text.primary,
                  fontWeight: 700,
                }}
              >
                Customize Today
              </h2>
              <button
                type="button"
                id="close-customization-btn"
                onClick={() => setIsCustomizing(false)}
                aria-label="Close customization modal"
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '20px',
                  color: palette.text.secondary,
                  cursor: 'pointer',
                  padding: '4px 8px',
                }}
              >
                <Icon name="x" />
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '13px', color: palette.text.secondary }}>
              Rearrange cards, rename custom labels, toggle visibility, and configure display
              options.
            </p>

            {/* Widget Reordering & Visibility */}
            <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
              <legend
                style={{
                  fontWeight: 700,
                  fontSize: '14px',
                  color: palette.text.primary,
                  marginBottom: `${spacing.xs}px`,
                }}
              >
                Cards & Ordering
              </legend>
              <div style={{ display: 'flex', flexDirection: 'column', gap: `${spacing.xs}px` }}>
                {[...homeLayout.widgets]
                  .sort((a, b) => a.order - b.order)
                  .map((widget, idx, arr) => (
                    <div
                      key={widget.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: `${spacing.xs}px ${spacing.sm}px`,
                        backgroundColor: palette.surfaceRaised,
                        borderRadius: `${radii.sm}px`,
                        border: `1px solid ${palette.border.subtle}`,
                        gap: `${spacing.sm}px`,
                      }}
                    >
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: `${spacing.xs}px`,
                          cursor: 'pointer',
                          flex: 1,
                        }}
                      >
                        <input
                          type="checkbox"
                          id={`toggle-widget-${widget.id}`}
                          checked={widget.visible}
                          onChange={() => handleToggleWidget(widget.id)}
                          style={{
                            width: '18px',
                            height: '18px',
                            accentColor: palette.action.primary,
                          }}
                        />
                        <span
                          style={{ fontSize: '13px', fontWeight: 600, color: palette.text.primary }}
                        >
                          {DEFAULT_WIDGET_LABELS[widget.id]}
                        </span>
                      </label>

                      {/* Custom Label Input */}
                      <input
                        type="text"
                        id={`label-input-${widget.id}`}
                        placeholder={DEFAULT_WIDGET_LABELS[widget.id]}
                        value={widget.customLabel || ''}
                        onChange={(e) => handleLabelChange(widget.id, e.target.value)}
                        maxLength={40}
                        aria-label={`Custom label for ${DEFAULT_WIDGET_LABELS[widget.id]}`}
                        style={{
                          fontSize: '12px',
                          padding: '4px 8px',
                          borderRadius: `${radii.sm}px`,
                          border: `1px solid ${palette.border.subtle}`,
                          backgroundColor: palette.surface,
                          color: palette.text.primary,
                          width: '160px',
                        }}
                      />

                      {/* Accessible Reorder Controls */}
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          type="button"
                          id={`move-up-${widget.id}`}
                          onClick={() => handleMoveWidget(widget.id, 'up')}
                          disabled={idx === 0}
                          aria-label={`Move ${DEFAULT_WIDGET_LABELS[widget.id]} up`}
                          style={{
                            padding: '4px 8px',
                            fontSize: '12px',
                            cursor: idx === 0 ? 'not-allowed' : 'pointer',
                            opacity: idx === 0 ? 0.4 : 1,
                            backgroundColor: palette.surface,
                            border: `1px solid ${palette.border.subtle}`,
                            borderRadius: '4px',
                            color: palette.text.primary,
                          }}
                        >
                          <Icon name="chevron-up" />
                        </button>
                        <button
                          type="button"
                          id={`move-down-${widget.id}`}
                          onClick={() => handleMoveWidget(widget.id, 'down')}
                          disabled={idx === arr.length - 1}
                          aria-label={`Move ${DEFAULT_WIDGET_LABELS[widget.id]} down`}
                          style={{
                            padding: '4px 8px',
                            fontSize: '12px',
                            cursor: idx === arr.length - 1 ? 'not-allowed' : 'pointer',
                            opacity: idx === arr.length - 1 ? 0.4 : 1,
                            backgroundColor: palette.surface,
                            border: `1px solid ${palette.border.subtle}`,
                            borderRadius: '4px',
                            color: palette.text.primary,
                          }}
                        >
                          <Icon name="chevron-down" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </fieldset>

            {/* Module Shortcuts Reordering & Visibility */}
            <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
              <legend
                style={{
                  fontWeight: 700,
                  fontSize: '14px',
                  color: palette.text.primary,
                  marginBottom: `${spacing.xs}px`,
                }}
              >
                Navigation Shortcuts & Ordering
              </legend>
              <div style={{ display: 'flex', flexDirection: 'column', gap: `${spacing.xs}px` }}>
                {[...homeLayout.moduleShortcuts]
                  .sort((a, b) => a.order - b.order)
                  .map((shortcut, idx, arr) => (
                    <div
                      key={shortcut.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: `${spacing.xs}px ${spacing.sm}px`,
                        backgroundColor: palette.surfaceRaised,
                        borderRadius: `${radii.sm}px`,
                        border: `1px solid ${palette.border.subtle}`,
                        gap: `${spacing.sm}px`,
                      }}
                    >
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: `${spacing.xs}px`,
                          cursor: 'pointer',
                          flex: 1,
                        }}
                      >
                        <input
                          type="checkbox"
                          id={`toggle-shortcut-${shortcut.id}`}
                          checked={shortcut.visible}
                          onChange={() => handleToggleShortcut(shortcut.id)}
                          style={{
                            width: '18px',
                            height: '18px',
                            accentColor: palette.action.primary,
                          }}
                        />
                        <span
                          style={{ fontSize: '13px', fontWeight: 600, color: palette.text.primary }}
                        >
                          <Icon name={MODULE_SHORTCUT_ICONS[shortcut.id]} />{' '}
                          {DEFAULT_MODULE_LABELS[shortcut.id] || shortcut.id}
                        </span>
                      </label>

                      {/* Custom Label Input */}
                      <input
                        type="text"
                        id={`shortcut-label-input-${shortcut.id}`}
                        placeholder={DEFAULT_MODULE_LABELS[shortcut.id] || shortcut.id}
                        value={shortcut.customLabel || ''}
                        onChange={(e) => handleShortcutLabelChange(shortcut.id, e.target.value)}
                        maxLength={40}
                        aria-label={`Custom label for ${DEFAULT_MODULE_LABELS[shortcut.id] || shortcut.id}`}
                        style={{
                          fontSize: '12px',
                          padding: '4px 8px',
                          borderRadius: `${radii.sm}px`,
                          border: `1px solid ${palette.border.subtle}`,
                          backgroundColor: palette.surface,
                          color: palette.text.primary,
                          width: '160px',
                        }}
                      />

                      {/* Accessible Reorder Controls */}
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          type="button"
                          id={`shortcut-move-up-${shortcut.id}`}
                          onClick={() => handleMoveShortcut(shortcut.id, 'up')}
                          disabled={idx === 0}
                          aria-label={`Move ${DEFAULT_MODULE_LABELS[shortcut.id] || shortcut.id} up`}
                          style={{
                            padding: '4px 8px',
                            fontSize: '12px',
                            cursor: idx === 0 ? 'not-allowed' : 'pointer',
                            opacity: idx === 0 ? 0.4 : 1,
                            backgroundColor: palette.surface,
                            border: `1px solid ${palette.border.subtle}`,
                            borderRadius: '4px',
                            color: palette.text.primary,
                          }}
                        >
                          <Icon name="chevron-up" />
                        </button>
                        <button
                          type="button"
                          id={`shortcut-move-down-${shortcut.id}`}
                          onClick={() => handleMoveShortcut(shortcut.id, 'down')}
                          disabled={idx === arr.length - 1}
                          aria-label={`Move ${DEFAULT_MODULE_LABELS[shortcut.id] || shortcut.id} down`}
                          style={{
                            padding: '4px 8px',
                            fontSize: '12px',
                            cursor: idx === arr.length - 1 ? 'not-allowed' : 'pointer',
                            opacity: idx === arr.length - 1 ? 0.4 : 1,
                            backgroundColor: palette.surface,
                            border: `1px solid ${palette.border.subtle}`,
                            borderRadius: '4px',
                            color: palette.text.primary,
                          }}
                        >
                          <Icon name="chevron-down" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </fieldset>

            {/* Display Density */}
            <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
              <legend
                style={{
                  fontWeight: 700,
                  fontSize: '14px',
                  color: palette.text.primary,
                  marginBottom: `${spacing.xs}px`,
                }}
              >
                Layout Density
              </legend>
              <div style={{ display: 'flex', gap: `${spacing.base}px` }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '13px',
                    color: palette.text.primary,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="density"
                    id="density-comfortable"
                    value="comfortable"
                    checked={homeLayout.density === 'comfortable'}
                    onChange={() => handleDensityChange('comfortable')}
                  />
                  Comfortable
                </label>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '13px',
                    color: palette.text.primary,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="density"
                    id="density-compact"
                    value="compact"
                    checked={homeLayout.density === 'compact'}
                    onChange={() => handleDensityChange('compact')}
                  />
                  Compact
                </label>
              </div>
            </fieldset>

            {/* Theme Selection */}
            <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
              <legend
                style={{
                  fontWeight: 700,
                  fontSize: '14px',
                  color: palette.text.primary,
                  marginBottom: `${spacing.xs}px`,
                }}
              >
                Theme
              </legend>
              <div style={{ display: 'flex', gap: `${spacing.base}px` }}>
                {(['system', 'light', 'dark'] as const).map((mode) => (
                  <label
                    key={mode}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '13px',
                      color: palette.text.primary,
                      cursor: 'pointer',
                      textTransform: 'capitalize',
                    }}
                  >
                    <input
                      type="radio"
                      name="theme"
                      id={`theme-${mode}`}
                      value={mode}
                      checked={themePreference === mode}
                      onChange={() => setTheme(mode)}
                    />
                    {mode}
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Favorite Folders Selection */}
            {workspaceFolders.length > 0 && (
              <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
                <legend
                  style={{
                    fontWeight: 700,
                    fontSize: '14px',
                    color: palette.text.primary,
                    marginBottom: `${spacing.xs}px`,
                  }}
                >
                  Pin Favorite Folders
                </legend>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {workspaceFolders.map((folder) => (
                    <label
                      key={folder.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontSize: '13px',
                        color: palette.text.primary,
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        id={`fav-folder-${folder.id}`}
                        checked={homeLayout.favoriteFolderIds.includes(folder.id)}
                        onChange={() => handleToggleFavoriteFolder(folder.id)}
                        style={{
                          width: '16px',
                          height: '16px',
                          accentColor: palette.action.primary,
                        }}
                      />
                      <span>
                        <Icon name="folder" /> {folder.name}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {/* Modal Conflict Notice */}
            {conflictState && (
              <div
                style={{
                  padding: `${spacing.sm}px`,
                  borderRadius: `${radii.sm}px`,
                  backgroundColor: palette.surfaceRaised,
                  border: `1px solid ${palette.status.warning || palette.border.subtle}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: `${spacing.xs}px`,
                }}
              >
                <div style={{ fontWeight: 700, color: palette.text.primary, fontSize: '13px' }}>
                  <Icon name="warning" /> Cloud Settings Conflict (revision{' '}
                  {conflictState.serverRevision})
                </div>
                <div style={{ fontSize: '12px', color: palette.text.secondary }}>
                  Another device saved preferences since this page was loaded. Your unsaved edits
                  are kept in this form.
                </div>
                <div style={{ display: 'flex', gap: `${spacing.xs}px` }}>
                  <Button
                    id="modal-keep-my-edits-btn"
                    variant="primary"
                    size="compact"
                    themeMode={themeMode}
                    onClick={handleKeepMyEdits}
                  >
                    Keep My Edits & Overwrite
                  </Button>
                  <Button
                    id="modal-discard-reload-btn"
                    variant="secondary"
                    size="compact"
                    themeMode={themeMode}
                    onClick={handleDiscardAndReload}
                  >
                    Discard & Load Cloud
                  </Button>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: `${spacing.sm}px`,
                paddingTop: `${spacing.base}px`,
                borderTop: `1px solid ${palette.border.subtle}`,
                flexWrap: 'wrap',
                gap: `${spacing.sm}px`,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <button
                  type="button"
                  id="restore-defaults-btn"
                  onClick={handleRestoreDefaults}
                  style={{
                    background: 'none',
                    border: `1px solid ${palette.border.subtle}`,
                    borderRadius: `${radii.sm}px`,
                    padding: '6px 12px',
                    fontSize: '13px',
                    color: palette.text.secondary,
                    cursor: 'pointer',
                    alignSelf: 'flex-start',
                  }}
                >
                  Restore Defaults
                </button>
                <span style={{ fontSize: '11px', color: palette.text.secondary }}>
                  Applies default card order and shortcut visibility without modifying personal
                  content.
                </span>
              </div>

              <div style={{ display: 'flex', gap: `${spacing.xs}px` }}>
                <Button
                  id="cancel-customization-btn"
                  variant="secondary"
                  size="compact"
                  themeMode={themeMode}
                  onClick={() => setIsCustomizing(false)}
                >
                  Cancel
                </Button>
                <Button
                  id="save-customization-btn"
                  variant="primary"
                  size="compact"
                  themeMode={themeMode}
                  onClick={() => void handleSavePreferences()}
                  disabled={isSavingLayout || hasUnsupportedVersion}
                >
                  {isSavingLayout ? 'Saving...' : 'Save Preferences'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const PLACES = [
  { href: '/files', label: 'Files', icon: 'folder', tone: 'violet' },
  { href: '/plan/calendar', label: 'Calendar', icon: 'calendar', tone: 'coral' },
  { href: '/expenses', label: 'Expenses', icon: 'wallet', tone: 'green' },
  { href: '/features', label: 'More', icon: 'tools', tone: 'sun' },
] as const;
