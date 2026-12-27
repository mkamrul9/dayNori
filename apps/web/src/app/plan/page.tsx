'use client';

import { Icon } from '@daynori/ui-web';
import React, { useState, useEffect, useRef, useId, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { colors, radii, spacing, typography } from '@daynori/design-tokens';
import { Button, Feedback, TaskRow, TaskDetailEditor } from '@daynori/ui-web';
import { ReminderAgendaView } from '../../components/ReminderAgendaView';
import { LoadingRows } from '../../components/AccountGate';
import { useCreateRequest } from '../../navigation/createRequest';
import { useShell } from '../../components/ShellContext';
import { toastOutcome } from '../../feedback/toast';
import { useAuth } from '../../components/AuthContext';
import { OfflineAccess } from '../../components/OfflineAccess';
import type { IndexedDbLocalRepository } from '../../data/indexedDbRepository';
import {
  createWorkspaceEngine,
  onWorkspaceChange,
  openLocalWorkspace,
  startWorkspaceEngine,
} from '../../data/localWorkspace';
import { type SyncEngine, type TaskRecord, type ItemHeaderRecord } from '@daynori/sync';
import { createApiClient, type DaynoriApiClient } from '@daynori/api-client';
import {
  isTaskOverdue,
  isTaskDueToday,
  compareTasksUpcoming,
  getCalendarDateInTimezone,
  addCalendarDays,
  TOUR_PRACTICE_TASK_TITLE,
  type TaskPriority,
  type TaskStatus,
  type TaskDeadline,
} from '@daynori/domain';
import { useTourOptional } from '../../tours/TourContext';
import { TourTarget } from '../../tours/TourTarget';
import { confirmTourRecordLoaded } from '../../tours/recordNavigation';

export type PlanViewFilter =
  'today' | 'upcoming' | 'overdue' | 'completed' | 'undated' | 'reminders' | 'all';
export type PlanSortBy = 'deadline' | 'priority' | 'createdAt';
export type PlanSortDir = 'asc' | 'desc';

export interface BulkActionReviewItem {
  id: string;
  revision: number;
  title: string;
}

const OFFLINE_NOTICE = 'You’re offline. Changes will be sent when you reconnect.';

export default function PlanPage() {
  const liveRegionId = useId();
  const { themeMode } = useShell();
  const palette = colors[themeMode];
  const { workspaceId, user } = useAuth();
  const tour = useTourOptional();

  // Active view filters
  const [activeView, setActiveView] = useState<PlanViewFilter>('today');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [sortBy, setSortBy] = useState<PlanSortBy>('deadline');
  const [sortDir, setSortDir] = useState<PlanSortDir>('asc');

  // Viewing timezone (defaults to system detected IANA zone)
  const [viewingTimezone, setViewingTimezone] = useState<string>(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  });

  // Bumped when the person switches to durable device storage, which reopens the workspace
  const [storeVersion, setStoreVersion] = useState(0);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isSelecting, setIsSelecting] = useState(false);

  // Tasks & real folders state
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [folders, setFolders] = useState<Array<{ id: string; name: string }>>([]);
  const [bulkMoveTargetFolderId, setBulkMoveTargetFolderId] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');

  // Set only while changes are not reaching the account; a healthy connection needs no notice
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Quick Capture State
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDeadlinePreset, setQuickDeadlinePreset] = useState<'none' | 'today' | 'tomorrow'>(
    'today'
  );

  // Task Detail Editor State
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(false);

  // Bulk Selection State
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [bulkActionConfirm, setBulkActionConfirm] = useState<{
    action: 'complete' | 'delete' | 'move';
    count: number;
    folderId?: string | null;
    reviewedItems: BulkActionReviewItem[];
  } | null>(null);

  // Undo Toast State
  const [undoToast, setUndoToast] = useState<{
    taskId: string;
    taskTitle: string;
    previousStatus: TaskStatus;
    previousCompletedAt: string | null;
    previousReopenedAt: string | null;
    previousHistory: TaskRecord['completionHistory'];
    previousRevision: number;
    expiresAt: number;
  } | null>(null);

  // Active references
  const localRepoRef = useRef<IndexedDbLocalRepository | null>(null);
  const syncEngineRef = useRef<SyncEngine | null>(null);
  const apiClientRef = useRef<DaynoriApiClient | null>(null);

  const announce = useCallback((msg: string) => {
    setLiveAnnouncement(msg);
    toastOutcome(msg);
  }, []);

  // Clear selection when view changes to prevent hidden actions
  useEffect(() => {
    setSelectedTaskIds(new Set());
  }, [activeView, selectedFolderId, priorityFilter]);

  // Flag dirty work while the task editor is open (ADR 0066 / Phase 70 Update banner)
  useEffect(() => {
    if (!(editingTask || isCreatingNew)) return;
    void import('../../editing/unsavedWork').then(({ setUnsavedWork }) => setUnsavedWork(true));
    return () => {
      void import('../../editing/unsavedWork').then(({ setUnsavedWork }) => setUnsavedWork(false));
    };
  }, [editingTask, isCreatingNew]);

  // Online / Offline tracking
  useEffect(() => {
    const handleOnline = () => {
      if (syncEngineRef.current) {
        syncEngineRef.current.setNetworkStatus('online');
      }
      setSyncNotice(null);
      announce('Network connected. Changes syncing.');
    };
    const handleOffline = () => {
      if (syncEngineRef.current) {
        syncEngineRef.current.setNetworkStatus('offline');
      }
      setSyncNotice(OFFLINE_NOTICE);
      announce('Network disconnected. Operating in offline mode.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [announce]);

  // Undo Toast countdown
  useEffect(() => {
    if (!undoToast) return;
    const timer = setInterval(() => {
      if (Date.now() >= undoToast.expiresAt) {
        setUndoToast(null);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [undoToast]);

  // Initialize Storage, API Proxy, and Sync Engine
  useEffect(() => {
    let isCancelled = false;

    // Reset view state when account/workspace changes to prevent cross-account exposure
    setTasks([]);
    setFolders([]);
    setSelectedTaskIds(new Set());

    // Stop prior sync engine & close prior repository
    if (syncEngineRef.current) {
      void syncEngineRef.current.stop();
      syncEngineRef.current = null;
    }
    if (localRepoRef.current) {
      void localRepoRef.current.close();
      localRepoRef.current = null;
    }

    if (!workspaceId || !user?.id) {
      setIsLoading(false);
      return;
    }

    // Reuse authenticated same-origin API proxy
    const client = createApiClient({
      baseUrl: '/api',
    });
    apiClientRef.current = client;

    let stopListening: (() => void) | null = null;
    const reportLoadFailure = (err: unknown) => {
      if (isCancelled) return;
      setErrorMessage(err instanceof Error ? err.message : 'Your tasks could not be loaded.');
    };

    async function initStorage() {
      setIsLoading(true);

      // Load real workspace folders via API proxy
      try {
        const folderRes = await client.listFolders(workspaceId!);
        if (!isCancelled && folderRes.data) {
          setFolders(folderRes.data.map((f) => ({ id: f.id, name: f.name })));
        }
      } catch {
        /* Ignore folder fetch failure in offline mode */
      }

      const namespace = { userId: user!.id, workspaceId: workspaceId! };
      try {
        const store = await openLocalWorkspace(namespace);
        const repo = store.repository;
        if (isCancelled) {
          await repo.close();
          return;
        }
        localRepoRef.current = repo;

        const engine = createWorkspaceEngine(store, namespace, client);
        syncEngineRef.current = engine;

        const readTasks = async () => {
          const localTasks = await repo.listTasks(workspaceId!);
          if (!isCancelled) setTasks(localTasks.filter((t) => t.deletedAt === null));
        };

        engine.onEvent((evt) => {
          if (isCancelled || evt.type !== 'state_changed') return;
          if (evt.status === 'synced') {
            setSyncNotice(null);
            void readTasks().catch(reportLoadFailure);
          } else if (evt.status === 'conflict') {
            setSyncNotice('A change needs your review before it can be saved to your account.');
          } else if (evt.status === 'error') {
            setSyncNotice('Some changes haven’t reached your account yet. Daynori will retry.');
          }
        });
        stopListening = onWorkspaceChange(() => void readTasks().catch(reportLoadFailure));

        await startWorkspaceEngine(engine, store);
        await readTasks();
        if (!isCancelled && !navigator.onLine) setSyncNotice(OFFLINE_NOTICE);
      } catch (err: unknown) {
        reportLoadFailure(err);
      }
      if (!isCancelled) setIsLoading(false);
    }

    void initStorage();

    return () => {
      isCancelled = true;
      stopListening?.();
      if (syncEngineRef.current) {
        void syncEngineRef.current.stop();
        syncEngineRef.current = null;
      }
      if (localRepoRef.current) {
        void localRepoRef.current.close();
        localRepoRef.current = null;
      }
    };
  }, [workspaceId, user?.id, storeVersion]);

  // Execute shared atomic transactional commands across storage and sync
  const executeTaskCommand = async (
    command: 'createTask' | 'updateTask' | 'completeTask' | 'reopenTask' | 'trashTask',
    task: TaskRecord,
    mutationPayload: Record<string, unknown>
  ): Promise<boolean> => {
    if (!workspaceId || !user?.id) return false;
    const reportMutation = tour?.captureMutation();

    // `task.serverRevision` is the revision the change was based on, never the next one: the
    // server assigns that, and a guess would be rejected as a conflict.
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
      updatedAt: task.updatedAt,
      deletedAt: task.deletedAt,
    };

    const emitTourLocalCommit = (operationId: string) => {
      void reportMutation?.({
        workspaceId,
        entityId: task.id,
        entityType: 'task',
        command,
        operationId,
      });
    };

    if (syncEngineRef.current) {
      try {
        const mutation = await syncEngineRef.current.saveItem(itemHeader, undefined, command, {
          payload: mutationPayload,
        });
        emitTourLocalCommit(mutation.operationId);
        return true;
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Storage write failed. Changes were not persisted.'
        );
        return false;
      }
    }
    setErrorMessage('Your workspace is still opening. Try again in a moment.');
    return false;
  };

  // Filter and Sort Tasks
  // Plan opens on Today, so point to tasks that would otherwise look lost.
  const undatedCount = useMemo(
    () =>
      tasks.filter(
        (t) =>
          !t.parentId &&
          t.status !== 'completed' &&
          t.status !== 'cancelled' &&
          t.deadline.type === 'none'
      ).length,
    [tasks]
  );

  const displayedTasks = useMemo(() => {
    const now = new Date();

    return tasks
      .filter((t) => {
        // Folder filter
        if (selectedFolderId !== null) {
          if (t.folderId !== selectedFolderId) return false;
        }

        // Priority filter
        if (priorityFilter !== 'all') {
          if (t.priority !== priorityFilter) return false;
        }

        // Subtasks: root view shows top-level tasks (parentId === null)
        if (t.parentId) {
          return false;
        }

        // View Filter
        switch (activeView) {
          case 'today':
            if (t.status === 'completed' || t.status === 'cancelled') return false;
            return (
              isTaskDueToday(t, now, viewingTimezone) || isTaskOverdue(t, now, viewingTimezone)
            );
          case 'upcoming':
            if (t.status === 'completed' || t.status === 'cancelled') return false;
            if (t.deadline.type === 'none') return false;
            return (
              !isTaskOverdue(t, now, viewingTimezone) && !isTaskDueToday(t, now, viewingTimezone)
            );
          case 'overdue':
            if (t.status === 'completed' || t.status === 'cancelled') return false;
            return isTaskOverdue(t, now, viewingTimezone);
          case 'completed':
            return t.status === 'completed';
          case 'undated':
            if (t.status === 'completed' || t.status === 'cancelled') return false;
            return t.deadline.type === 'none';
          case 'all':
          default:
            return true;
        }
      })
      .sort((a, b) => {
        if (sortBy === 'deadline') {
          const comp = compareTasksUpcoming(a, b, viewingTimezone);
          return sortDir === 'asc' ? comp : -comp;
        }
        if (sortBy === 'priority') {
          const weights = { urgent: 4, high: 3, normal: 2, low: 1 };
          const diff = weights[b.priority] - weights[a.priority];
          return sortDir === 'asc' ? diff : -diff;
        }
        // createdAt
        const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        return sortDir === 'asc' ? diff : -diff;
      });
  }, [tasks, selectedFolderId, priorityFilter, activeView, viewingTimezone, sortBy, sortDir]);

  // Helper to find child subtasks for a parent task
  const getSubtasksForParent = useCallback(
    (parentId: string) => {
      return tasks.filter((t) => t.parentId === parentId && t.deletedAt === null);
    },
    [tasks]
  );

  useCreateRequest('task', () => {
    setIsCreatingNew(true);
    setActiveView('all');
  });

  // Open create editor when an older link to a new task lands on Plan.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('tourCreate') !== 'task') return;
    setIsCreatingNew(true);
    setActiveView('all');
    if (tour?.practiceTaskId) {
      // Prefill handled via TaskDetailEditor initial props below.
    }
    params.delete('tourCreate');
    const next = `${window.location.pathname}${params.toString() ? `?${params}` : ''}`;
    window.history.replaceState({}, '', next);
  }, [tour?.practiceTaskId]);

  // Register Save control as semantic tour target while the editor is open for create.
  useEffect(() => {
    if (!tour || !isCreatingNew) return;
    const el = document.querySelector(
      '[data-tour-target="create.task.save"]'
    ) as HTMLElement | null;
    tour.registerTarget('create.task.save', el);
    return () => tour.registerTarget('create.task.save', null);
  }, [tour, isCreatingNew, editingTask]);

  // Quick Task Creation (timezone-aware calendar dates)
  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = quickTitle.trim();
    if (!cleanTitle || !workspaceId || !user?.id) return;

    let deadline: TaskDeadline = { type: 'none' };
    const todayDateStr = getCalendarDateInTimezone(new Date(), viewingTimezone);
    if (quickDeadlinePreset === 'today') {
      deadline = { type: 'date', date: todayDateStr };
    } else if (quickDeadlinePreset === 'tomorrow') {
      const tomorrowDateStr = addCalendarDays(todayDateStr, 1);
      deadline = { type: 'date', date: tomorrowDateStr };
    }

    const usePracticeId = tour?.getPracticeCreationId('task');
    const taskId = usePracticeId || crypto.randomUUID();
    const nowIso = new Date().toISOString();

    const newTask: TaskRecord = {
      id: taskId,
      workspaceId,
      folderId: selectedFolderId ?? null,
      title: cleanTitle,
      details: null,
      priority: 'normal',
      status: 'todo',
      deadline,
      completedAt: null,
      reopenedAt: null,
      completionHistory: [],
      parentId: null,
      subtaskOrder: 0,
      tags: [],
      serverRevision: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
      deletedAt: null,
    };

    const mutationPayload = {
      title: cleanTitle,
      priority: 'normal',
      deadline,
      folderId: selectedFolderId,
    };

    // Atomic durable write
    const ok = await executeTaskCommand('createTask', newTask, mutationPayload);
    if (ok) {
      setQuickTitle('');
      setTasks((prev) => [newTask, ...prev]);
      announce(`Created task: ${cleanTitle}`);
    }
    // On failure, quickTitle is deliberately retained
  };

  // Navigate from reminder target
  const handleNavigateReminderTarget = useCallback(
    (targetType: string, targetId: string) => {
      if (targetType === 'task') {
        const found = tasks.find((t) => t.id === targetId && t.deletedAt === null);
        if (found) {
          setEditingTask(found);
          setLiveAnnouncement(`Opened reminder target task: ${found.title}`);
          if (user?.id && workspaceId)
            void confirmTourRecordLoaded({
              accountUserId: user.id,
              workspaceId,
              entityId: found.id,
              entityType: 'task',
            });
        }
      }
    },
    [tasks, user?.id, workspaceId]
  );

  // Resolve canonical / notification deep links (?taskId= / ?task= / ?targetId=&targetType=…)
  useEffect(() => {
    if (typeof window === 'undefined' || !workspaceId || tasks.length === 0) return;
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const paramWsId = searchParams.get('workspaceId');
      const targetId =
        searchParams.get('targetId') || searchParams.get('taskId') || searchParams.get('task');
      const targetType = searchParams.get('targetType') || 'task';
      const reminderInstanceId = searchParams.get('reminderInstanceId');

      if (paramWsId && paramWsId !== workspaceId) {
        console.warn(
          '[Plan] Ignoring notification deep link for unauthorized workspace:',
          paramWsId
        );
        return;
      }

      const viewParam = searchParams.get('view');
      if (
        viewParam === 'today' ||
        viewParam === 'upcoming' ||
        viewParam === 'overdue' ||
        viewParam === 'completed' ||
        viewParam === 'undated' ||
        viewParam === 'reminders' ||
        viewParam === 'all'
      ) {
        setActiveView(viewParam);
      } else if (viewParam === 'tasks') {
        setActiveView('all');
      }

      if (targetId) {
        handleNavigateReminderTarget(targetType, targetId);
      } else if (reminderInstanceId) {
        setActiveView('reminders');
      }
    } catch {
      // Ignore
    }
  }, [workspaceId, tasks, handleNavigateReminderTarget]);

  // Toggle Task Completion
  const handleToggleComplete = async (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || !workspaceId || !user?.id) return;

    const isCompleting = task.status !== 'completed';
    const newStatus: TaskStatus = isCompleting ? 'completed' : 'todo';
    const nowIso = new Date().toISOString();

    const previousHistory = [...task.completionHistory];
    const previousCompletedAt = task.completedAt;
    const previousReopenedAt = task.reopenedAt;
    const previousStatus = task.status;
    const previousRevision = task.serverRevision;

    const updatedTask: TaskRecord = {
      ...task,
      status: newStatus,
      completedAt: isCompleting ? nowIso : null,
      reopenedAt: !isCompleting ? nowIso : task.reopenedAt,
      completionHistory: isCompleting
        ? [...task.completionHistory, { completedAt: nowIso }]
        : [
            ...task.completionHistory,
            { completedAt: task.completedAt || nowIso, reopenedAt: nowIso },
          ],
      serverRevision: task.serverRevision,
      updatedAt: nowIso,
    };

    const mutationPayload = {
      status: newStatus,
      completedAt: updatedTask.completedAt,
      reopenedAt: updatedTask.reopenedAt,
    };

    const ok = await executeTaskCommand(
      isCompleting ? 'completeTask' : 'reopenTask',
      updatedTask,
      mutationPayload
    );

    if (ok) {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updatedTask : t)));

      if (isCompleting) {
        announce(`Task "${task.title}" completed.`);
        setUndoToast({
          taskId,
          taskTitle: task.title,
          previousStatus,
          previousCompletedAt,
          previousReopenedAt,
          previousHistory,
          previousRevision,
          expiresAt: Date.now() + 5000,
        });
      } else {
        announce(`Task "${task.title}" reopened.`);
      }
    }
  };

  // Revision-protected Undo Completion without fabricating extra history
  const handleUndo = async () => {
    if (!undoToast) return;
    const {
      taskId,
      taskTitle,
      previousStatus,
      previousCompletedAt,
      previousReopenedAt,
      previousHistory,
      previousRevision,
    } = undoToast;
    setUndoToast(null);

    const task = tasks.find((t) => t.id === taskId);
    if (!task || !workspaceId || !user?.id) return;

    const nowIso = new Date().toISOString();
    const restoredTask: TaskRecord = {
      ...task,
      status: previousStatus,
      completedAt: previousCompletedAt,
      reopenedAt: previousReopenedAt,
      completionHistory: previousHistory,
      serverRevision: task.serverRevision,
      updatedAt: nowIso,
    };

    const ok = await executeTaskCommand('reopenTask', restoredTask, {
      status: previousStatus,
      completedAt: previousCompletedAt,
      reopenedAt: previousReopenedAt,
      baseRevision: previousRevision,
    });

    if (ok) {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? restoredTask : t)));
      announce(`Undid completion for "${taskTitle}".`);
    }
  };

  // Save Task from Detail Editor
  const handleSaveDetailTask = async (data: {
    title: string;
    details?: string | null;
    priority: TaskPriority;
    status: TaskStatus;
    deadline: TaskDeadline;
    folderId?: string | null;
    tags: string[];
    subtasks?: Array<{ id?: string; title: string; status: TaskStatus }>;
  }) => {
    if (!workspaceId || !user?.id) return;
    const nowIso = new Date().toISOString();

    if (editingTask) {
      // Update existing task
      const updated: TaskRecord = {
        ...editingTask,
        title: data.title,
        details: data.details ?? null,
        priority: data.priority,
        status: data.status,
        deadline: data.deadline,
        folderId: data.folderId ?? null,
        tags: data.tags,
        serverRevision: editingTask.serverRevision,
        updatedAt: nowIso,
      };

      const mutationPayload = {
        title: data.title,
        details: data.details ?? null,
        priority: data.priority,
        status: data.status,
        deadline: data.deadline,
        folderId: data.folderId ?? null,
        tags: data.tags,
      };

      const ok = await executeTaskCommand('updateTask', updated, mutationPayload);
      if (ok) {
        setTasks((prev) => prev.map((t) => (t.id === editingTask.id ? updated : t)));

        // Persist newly added subtasks atomically
        if (data.subtasks && data.subtasks.length > 0) {
          for (let i = 0; i < data.subtasks.length; i++) {
            const st = data.subtasks[i]!;
            if (!st.id) {
              const subtaskId = crypto.randomUUID();
              const newSubtask: TaskRecord = {
                id: subtaskId,
                workspaceId,
                folderId: data.folderId ?? null,
                title: st.title,
                details: null,
                priority: data.priority,
                status: st.status,
                deadline: { type: 'none' },
                completedAt: null,
                reopenedAt: null,
                completionHistory: [],
                parentId: editingTask.id,
                subtaskOrder: i + 1,
                tags: [],
                serverRevision: 0,
                createdAt: nowIso,
                updatedAt: nowIso,
                deletedAt: null,
              };
              const subOk = await executeTaskCommand('createTask', newSubtask, {
                title: st.title,
                parentId: editingTask.id,
                subtaskOrder: i + 1,
              });
              if (subOk) {
                setTasks((prev) => [...prev, newSubtask]);
              }
            }
          }
        }

        setEditingTask(null);
        announce(`Updated task "${data.title}"`);
      }
    } else {
      // Create fresh task from editor (deterministic practice ID during tour save step)
      const usePracticeId = tour?.getPracticeCreationId('task');
      const newId = usePracticeId || crypto.randomUUID();
      const freshTask: TaskRecord = {
        id: newId,
        workspaceId,
        folderId: data.folderId ?? null,
        title: data.title,
        details: data.details ?? null,
        priority: data.priority,
        status: data.status,
        deadline: data.deadline,
        completedAt: data.status === 'completed' ? nowIso : null,
        reopenedAt: null,
        completionHistory: data.status === 'completed' ? [{ completedAt: nowIso }] : [],
        parentId: null,
        subtaskOrder: 0,
        tags: data.tags,
        serverRevision: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null,
      };

      const mutationPayload = {
        title: data.title,
        details: data.details ?? null,
        priority: data.priority,
        status: data.status,
        deadline: data.deadline,
        folderId: data.folderId ?? null,
        tags: data.tags,
      };

      const ok = await executeTaskCommand('createTask', freshTask, mutationPayload);
      if (ok) {
        setTasks((prev) => [freshTask, ...prev]);
        setIsCreatingNew(false);
        announce(`Created task "${data.title}"`);
      }
    }
  };

  // Delete / Trash Task preserving payload as tombstone
  const handleDeleteTask = async () => {
    if (!editingTask || !workspaceId || !user?.id) return;
    const taskId = editingTask.id;
    const taskTitle = editingTask.title;
    const nowIso = new Date().toISOString();

    const trashedTask: TaskRecord = {
      ...editingTask,
      deletedAt: nowIso,
      serverRevision: editingTask.serverRevision,
      updatedAt: nowIso,
    };

    const ok = await executeTaskCommand('trashTask', trashedTask, {
      deletedAt: nowIso,
    });

    if (ok) {
      setTasks((prev) => prev.filter((t) => t.id !== taskId && t.parentId !== taskId));
      setEditingTask(null);
      announce(`Moved task "${taskTitle}" to trash.`);
    }
  };

  // Bulk Actions
  const handleSelectTask = (taskId: string, selected: boolean) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (selected) {
        next.add(taskId);
      } else {
        next.delete(taskId);
      }
      return next;
    });
  };

  const handleSelectAllVisible = (selected: boolean) => {
    if (selected) {
      const allIds = new Set(displayedTasks.map((t) => t.id));
      setSelectedTaskIds(allIds);
    } else {
      setSelectedTaskIds(new Set());
    }
  };

  // Open Bulk Action Confirmation capturing reviewed IDs and revisions
  const handleOpenBulkConfirm = (
    action: 'complete' | 'delete' | 'move',
    folderId?: string | null
  ) => {
    const reviewedItems: BulkActionReviewItem[] = [];
    for (const id of selectedTaskIds) {
      const t = tasks.find((item) => item.id === id);
      if (t) {
        reviewedItems.push({ id: t.id, revision: t.serverRevision, title: t.title });
      }
    }

    if (reviewedItems.length === 0) return;

    setBulkActionConfirm({
      action,
      count: reviewedItems.length,
      folderId: folderId ?? null,
      reviewedItems,
    });
  };

  // Execute Bulk Action with scope revalidation and explicit partial failure reporting
  const handleExecuteBulkAction = async () => {
    if (!bulkActionConfirm || !workspaceId || !user?.id) return;
    const { action, folderId: targetFolderId, reviewedItems } = bulkActionConfirm;
    setBulkActionConfirm(null);
    setSelectedTaskIds(new Set());

    const nowIso = new Date().toISOString();
    let succeededCount = 0;
    const failedTitles: string[] = [];

    for (const reviewed of reviewedItems) {
      // Revalidate item presence, scope, and revision
      const currentTask = tasks.find((t) => t.id === reviewed.id && t.workspaceId === workspaceId);
      if (!currentTask || currentTask.serverRevision !== reviewed.revision) {
        failedTitles.push(reviewed.title);
        continue;
      }

      if (action === 'complete') {
        const updated: TaskRecord = {
          ...currentTask,
          status: 'completed',
          completedAt: nowIso,
          completionHistory: [...currentTask.completionHistory, { completedAt: nowIso }],
          serverRevision: currentTask.serverRevision,
          updatedAt: nowIso,
        };
        const ok = await executeTaskCommand('completeTask', updated, {
          status: 'completed',
          completedAt: nowIso,
        });
        if (ok) {
          setTasks((prev) => prev.map((t) => (t.id === reviewed.id ? updated : t)));
          succeededCount++;
        } else {
          failedTitles.push(reviewed.title);
        }
      } else if (action === 'delete') {
        const trashed: TaskRecord = {
          ...currentTask,
          deletedAt: nowIso,
          serverRevision: currentTask.serverRevision,
          updatedAt: nowIso,
        };
        const ok = await executeTaskCommand('trashTask', trashed, {
          deletedAt: nowIso,
        });
        if (ok) {
          setTasks((prev) =>
            prev.filter((t) => t.id !== reviewed.id && t.parentId !== reviewed.id)
          );
          succeededCount++;
        } else {
          failedTitles.push(reviewed.title);
        }
      } else if (action === 'move') {
        const moved: TaskRecord = {
          ...currentTask,
          folderId: targetFolderId ?? null,
          serverRevision: currentTask.serverRevision,
          updatedAt: nowIso,
        };
        const ok = await executeTaskCommand('updateTask', moved, {
          folderId: targetFolderId ?? null,
        });
        if (ok) {
          setTasks((prev) => prev.map((t) => (t.id === reviewed.id ? moved : t)));
          succeededCount++;
        } else {
          failedTitles.push(reviewed.title);
        }
      }
    }

    if (failedTitles.length > 0) {
      setErrorMessage(
        `Action partially succeeded: ${succeededCount} processed, but ${failedTitles.length} items failed or had conflicting edits (${failedTitles.join(', ')}).`
      );
    } else {
      announce(`Processed ${succeededCount} tasks successfully.`);
    }
  };

  return (
    <div className="dn-page">
      {/* Screen reader live announcements */}
      <div id={liveRegionId} role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <div className="dn-page-head">
        <h1>Plan</h1>
        <div className="dn-page-actions">
          <Link
            href="/plan/calendar"
            id="plan-calendar-link"
            data-tour-target="plan.calendar"
            onClick={() => void tour?.reportTargetActivated('plan.calendar')}
            className="dn-icon-button"
            aria-label="Calendar"
          >
            <Icon name="calendar" size={22} />
          </Link>
        </div>
      </div>

      {syncNotice ? (
        <div style={{ marginBottom: `${spacing.md}px` }}>
          <Feedback severity="warning" message={syncNotice} />
        </div>
      ) : null}

      {/* Error message banner */}
      {errorMessage && (
        <div style={{ marginBottom: `${spacing.md}px` }}>
          <Feedback
            severity="danger"
            message={errorMessage}
            onDismiss={() => setErrorMessage(null)}
          />
        </div>
      )}

      <form onSubmit={handleQuickAdd}>
        <div className="dn-field-row">
          <input
            type="text"
            className="dn-input"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Add a task"
            aria-label="Add a task"
            enterKeyHint="done"
          />
          {quickTitle.trim() ? (
            <Button themeMode={themeMode} type="submit" variant="primary">
              Add
            </Button>
          ) : null}
        </div>
        {/* The due date only matters once there is something to add. */}
        {quickTitle.trim() ? (
          <div className="dn-tabs" role="group" aria-label="Due" style={{ marginTop: '8px' }}>
            {(
              [
                { key: 'today', label: 'Today' },
                { key: 'tomorrow', label: 'Tomorrow' },
                { key: 'none', label: 'No date' },
              ] as const
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={quickDeadlinePreset === p.key}
                onClick={() => setQuickDeadlinePreset(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>
        ) : null}
      </form>

      {/* View Tabs */}
      <div className="dn-tab-bar">
        <div
          role="tablist"
          aria-label="Task views"
          data-tour-target="plan.filter"
          className="dn-tabs"
        >
          {(
            [
              { key: 'today', label: 'Today' },
              { key: 'upcoming', label: 'Upcoming' },
              { key: 'overdue', label: 'Overdue' },
              { key: 'undated', label: 'No date' },
              { key: 'all', label: 'All' },
              { key: 'completed', label: 'Done' },
              { key: 'reminders', label: 'Reminders' },
            ] as const
          ).map((tab) => {
            const isSelected = activeView === tab.key;
            return (
              <button
                key={tab.key}
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  const report = tour?.captureEvidence();
                  setActiveView(tab.key);
                  requestAnimationFrame(() => {
                    void report?.({
                      type: 'filter_changed',
                      filterId: `plan:${tab.key}`,
                      filterCleared: tab.key === 'all',
                    });
                  });
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        {activeView === 'reminders' ? null : (
          <button
            type="button"
            className="dn-icon-button"
            aria-label="Filter and sort"
            aria-expanded={isFilterOpen}
            aria-controls="plan-filters"
            onClick={() => setIsFilterOpen((open) => !open)}
          >
            <Icon name="sliders" size={20} />
          </button>
        )}
      </div>

      {activeView === 'reminders' ? (
        <ReminderAgendaView
          workspaceId={workspaceId}
          isAuthenticated={Boolean(user && workspaceId)}
          userId={user?.id}
          apiClient={apiClientRef.current || createApiClient({ baseUrl: '/api' })}
          themeMode={themeMode}
          onNavigateToItem={handleNavigateReminderTarget}
        />
      ) : (
        <>
          {isFilterOpen ? (
            <div id="plan-filters" className="dn-filters">
              <label>
                Priority
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
                >
                  <option value="all">Any</option>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                </select>
              </label>
              {folders.length > 0 ? (
                <label>
                  Folder
                  <select
                    value={selectedFolderId || ''}
                    onChange={(e) => setSelectedFolderId(e.target.value ? e.target.value : null)}
                  >
                    <option value="">Any</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label>
                Sort by
                <select
                  value={`${sortBy}:${sortDir}`}
                  onChange={(e) => {
                    const [by, dir] = e.target.value.split(':');
                    setSortBy(by as PlanSortBy);
                    setSortDir(dir as PlanSortDir);
                  }}
                >
                  <option value="deadline:asc">Due soonest</option>
                  <option value="deadline:desc">Due latest</option>
                  <option value="priority:asc">Priority</option>
                  <option value="priority:desc">Priority, reversed</option>
                  <option value="createdAt:desc">Newest</option>
                  <option value="createdAt:asc">Oldest</option>
                </select>
              </label>
              <label>
                Show times in
                <select
                  value={viewingTimezone}
                  onChange={(e) => setViewingTimezone(e.target.value)}
                >
                  {[
                    ...new Set([
                      viewingTimezone,
                      Intl.DateTimeFormat().resolvedOptions().timeZone,
                      'UTC',
                      'Asia/Dhaka',
                      'America/New_York',
                      'Europe/London',
                    ]),
                  ].map((zone) => (
                    <option key={zone} value={zone}>
                      {zone.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </label>
              {displayedTasks.length > 0 ? (
                <Button
                  themeMode={themeMode}
                  variant="secondary"
                  aria-pressed={isSelecting}
                  onClick={() => {
                    setIsSelecting(!isSelecting);
                    setSelectedTaskIds(new Set());
                  }}
                >
                  {isSelecting ? 'Stop selecting' : 'Select several'}
                </Button>
              ) : null}
            </div>
          ) : null}

          {isSelecting && displayedTasks.length > 0 ? (
            <label className="dn-field-row" style={{ minHeight: '44px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={selectedTaskIds.size === displayedTasks.length}
                onChange={(e) => handleSelectAllVisible(e.target.checked)}
                aria-label="Select all visible tasks"
              />
              Select all
            </label>
          ) : null}

          {/* Bulk Action Bar (when tasks are selected) */}
          {selectedTaskIds.size > 0 && (
            <div
              role="region"
              aria-label="Bulk actions"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: `${spacing.sm}px`,
                padding: `${spacing.sm}px ${spacing.base}px`,
                backgroundColor: themeMode === 'dark' ? '#1e293b' : '#eff6ff',
                border: `1px solid ${palette.action.primary}`,
                borderRadius: radii.card,
                marginBottom: `${spacing.base}px`,
              }}
            >
              <span style={{ fontSize: '14px', fontWeight: 600, color: palette.action.primary }}>
                {selectedTaskIds.size} {selectedTaskIds.size === 1 ? 'task' : 'tasks'} selected
              </span>
              <div
                style={{
                  display: 'flex',
                  gap: `${spacing.xs}px`,
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}
              >
                <Button
                  themeMode={themeMode}
                  size="compact"
                  variant="secondary"
                  onClick={() => handleOpenBulkConfirm('complete')}
                >
                  Mark Complete
                </Button>
                {folders.length > 0 && (
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                    <select
                      value={bulkMoveTargetFolderId}
                      onChange={(e) => setBulkMoveTargetFolderId(e.target.value)}
                      aria-label="Select target folder for bulk move"
                      style={{
                        padding: '3px 8px',
                        fontSize: '12px',
                        borderRadius: radii.sm,
                        border: `1px solid ${palette.border.subtle}`,
                        backgroundColor: palette.surface,
                        color: palette.text.primary,
                      }}
                    >
                      <option value="">Move to Inbox (None)</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    <Button
                      themeMode={themeMode}
                      size="compact"
                      variant="secondary"
                      onClick={() => handleOpenBulkConfirm('move', bulkMoveTargetFolderId || null)}
                    >
                      Move
                    </Button>
                  </div>
                )}
                <Button
                  themeMode={themeMode}
                  size="compact"
                  variant="danger"
                  onClick={() => handleOpenBulkConfirm('delete')}
                >
                  Delete Selected
                </Button>
                <Button
                  themeMode={themeMode}
                  size="compact"
                  variant="subtle"
                  onClick={() => setSelectedTaskIds(new Set())}
                >
                  Clear
                </Button>
              </div>
            </div>
          )}

          {/* Task List */}
          {isLoading ? (
            <LoadingRows label="Loading your tasks" />
          ) : displayedTasks.length === 0 ? (
            <div className="dn-empty">
              <p>
                {activeView === 'today'
                  ? 'No tasks due today'
                  : activeView === 'overdue'
                    ? 'No overdue tasks'
                    : activeView === 'upcoming'
                      ? 'No upcoming tasks'
                      : activeView === 'completed'
                        ? 'No completed tasks'
                        : activeView === 'undated'
                          ? 'No tasks without a date'
                          : 'No tasks found'}
              </p>
              {activeView === 'today' && undatedCount > 0 ? (
                <button
                  type="button"
                  className="dn-soft-button"
                  onClick={() => setActiveView('undated')}
                >
                  {undatedCount === 1
                    ? 'See 1 task with no date'
                    : `See ${undatedCount} tasks with no date`}
                </button>
              ) : null}
            </div>
          ) : (
            <div role="list" aria-label="Task list" className="dn-surface">
              {displayedTasks.map((task) => {
                const childSubtasks = getSubtasksForParent(task.id);
                const completedCount = childSubtasks.filter((s) => s.status === 'completed').length;
                const subtaskCount =
                  childSubtasks.length > 0
                    ? { completed: completedCount, total: childSubtasks.length }
                    : undefined;

                const isPractice =
                  Boolean(tour?.practiceTaskId) && task.id === tour?.practiceTaskId;
                const row = (
                  <TaskRow
                    id={task.id}
                    title={task.title}
                    details={task.details}
                    priority={task.priority}
                    status={task.status}
                    deadline={task.deadline}
                    folderName={folders.find((f) => f.id === task.folderId)?.name}
                    tags={task.tags}
                    subtaskCount={subtaskCount}
                    depth={1}
                    isSelected={selectedTaskIds.has(task.id)}
                    themeMode={themeMode}
                    userTimezone={viewingTimezone}
                    onToggleComplete={handleToggleComplete}
                    onSelect={isSelecting ? handleSelectTask : undefined}
                    onClick={() => {
                      setEditingTask(task);
                      if (tour?.isPresenting) {
                        void tour.captureEvidence(task.id)({
                          type: 'entity_opened',
                          entityId: task.id,
                          entityType: 'task',
                          targetId: 'plan.task.practice',
                          recordLoaded: true,
                        });
                      }
                    }}
                  />
                );
                return (
                  <React.Fragment key={task.id}>
                    {isPractice ? (
                      <TourTarget id="plan.task.practice" reportActivate={false}>
                        <TourTarget id="task.complete" reportActivate={false}>
                          {row}
                        </TourTarget>
                      </TourTarget>
                    ) : (
                      row
                    )}

                    {/* Indented Subtask Rows */}
                    {childSubtasks.map((subtask) => (
                      <TaskRow
                        key={subtask.id}
                        id={subtask.id}
                        title={subtask.title}
                        details={subtask.details}
                        priority={subtask.priority}
                        status={subtask.status}
                        deadline={subtask.deadline}
                        tags={subtask.tags}
                        depth={2}
                        isSelected={selectedTaskIds.has(subtask.id)}
                        themeMode={themeMode}
                        userTimezone={viewingTimezone}
                        onToggleComplete={handleToggleComplete}
                        onSelect={isSelecting ? handleSelectTask : undefined}
                        onClick={() => setEditingTask(subtask)}
                      />
                    ))}
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Floating Undo Toast */}
      {undoToast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: 'calc(var(--daynori-bottom-nav-height, 0px) + 24px)',
            left: '16px',
            right: '16px',
            maxWidth: '480px',
            marginInline: 'auto',
            justifyContent: 'space-between',
            backgroundColor: themeMode === 'dark' ? '#1e293b' : '#0f172a',
            color: '#ffffff',
            padding: `${spacing.sm}px ${spacing.base}px`,
            borderRadius: radii.card,
            display: 'flex',
            alignItems: 'center',
            gap: `${spacing.base}px`,
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)',
            zIndex: 1100,
          }}
        >
          <span>Completed "{undoToast.taskTitle}".</span>
          <TourTarget id="task.undo-complete">
            <Button themeMode={themeMode} size="compact" variant="secondary" onClick={handleUndo}>
              Undo
            </Button>
          </TourTarget>
        </div>
      )}

      {/* Bulk Action Confirmation Modal */}
      {bulkActionConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-confirm-title"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: `${spacing.md}px`,
            zIndex: 1200,
          }}
        >
          <div
            style={{
              backgroundColor: palette.surface,
              color: palette.text.primary,
              borderRadius: radii.sheet,
              padding: `${spacing.lg}px`,
              maxWidth: '440px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
            }}
          >
            <h2
              id="bulk-confirm-title"
              style={{
                fontSize: `${typography.webScale.sectionHeading}px`,
                fontFamily: typography.fontFamily.sans,
                fontWeight: 600,
                margin: 0,
                marginBottom: '8px',
              }}
            >
              Confirm Bulk{' '}
              {bulkActionConfirm.action === 'complete'
                ? 'Completion'
                : bulkActionConfirm.action === 'delete'
                  ? 'Deletion'
                  : 'Move'}
            </h2>
            <p
              style={{
                fontSize: `${typography.webScale.body}px`,
                fontFamily: typography.fontFamily.sans,
                color: palette.text.secondary,
                marginBottom: `${spacing.lg}px`,
              }}
            >
              Are you sure you want to{' '}
              {bulkActionConfirm.action === 'complete'
                ? 'mark as completed'
                : bulkActionConfirm.action === 'delete'
                  ? 'move to trash'
                  : `move to ${folders.find((f) => f.id === bulkActionConfirm.folderId)?.name || 'Inbox'}`}{' '}
              <strong>{bulkActionConfirm.count} selected tasks</strong>? This action will apply to
              all reviewed selections.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: `${spacing.sm}px` }}>
              <Button
                themeMode={themeMode}
                variant="subtle"
                size="compact"
                onClick={() => setBulkActionConfirm(null)}
              >
                Cancel
              </Button>
              <Button
                themeMode={themeMode}
                variant={bulkActionConfirm.action === 'delete' ? 'danger' : 'primary'}
                size="compact"
                onClick={handleExecuteBulkAction}
              >
                Confirm{' '}
                {bulkActionConfirm.action === 'complete'
                  ? 'Complete'
                  : bulkActionConfirm.action === 'delete'
                    ? 'Delete'
                    : 'Move'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Task Detail Editor Modal — full-screen on narrow; preserves unsaved-work for PWA Update */}
      {(editingTask || isCreatingNew) && (
        <TaskDetailEditor
          id={editingTask?.id}
          initialTitle={
            editingTask?.title ||
            (isCreatingNew &&
            tour?.isPresenting &&
            tour.activeChapter?.currentStepId === 'save-task'
              ? TOUR_PRACTICE_TASK_TITLE
              : '')
          }
          initialDetails={editingTask?.details || ''}
          initialPriority={editingTask?.priority || 'normal'}
          initialStatus={editingTask?.status || 'todo'}
          initialDeadline={editingTask?.deadline || { type: 'none' }}
          initialFolderId={editingTask?.folderId || selectedFolderId}
          initialTags={editingTask?.tags || []}
          initialSubtasks={
            editingTask
              ? getSubtasksForParent(editingTask.id).map((s) => ({
                  id: s.id,
                  title: s.title,
                  status: s.status,
                }))
              : []
          }
          folders={folders}
          themeMode={themeMode}
          userTimezone={viewingTimezone}
          onSave={async (task) => {
            await handleSaveDetailTask(task);
            const { setUnsavedWork } = await import('../../editing/unsavedWork');
            setUnsavedWork(false);
          }}
          onClose={() => {
            void import('../../editing/unsavedWork').then(({ setUnsavedWork }) =>
              setUnsavedWork(false)
            );
            setEditingTask(null);
            setIsCreatingNew(false);
          }}
          onDelete={handleDeleteTask}
        />
      )}

      {isLoading ? null : (
        <OfflineAccess onEnabled={() => setStoreVersion((version) => version + 1)} />
      )}
    </div>
  );
}
