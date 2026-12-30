'use client';

import { Icon } from '@daynori/ui-web';
import React, { useState, useEffect, useRef, useId, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { colors, radii, spacing } from '@daynori/design-tokens';
import { Button, Dialog, Feedback, TextField } from '@daynori/ui-web';
import { formatNoriDate } from '@daynori/sync';
import { LoadingRows } from '../../../components/AccountGate';
import { useShell } from '../../../components/ShellContext';
import { toastOutcome } from '../../../feedback/toast';
import { useAuth } from '../../../components/AuthContext';
import { createApiClient, type DaynoriApiClient } from '@daynori/api-client';
import {
  addCalendarDays,
  buildMonthGrid,
  getCalendarDateInTimezone,
  buildCalendarReadModel,
  getCalendarDateTimeParts,
  checkLocalTimeDisambiguation,
  validateCalendarEventTitle,
  validateCalendarEventInterval,
  type CalendarItem,
  type CalendarPersonalEventItem,
  type JournalDateIndicator,
} from '@daynori/domain';
import { onWorkspaceChange, openLocalWorkspace } from '../../../data/localWorkspace';
import { getActiveWebSyncEngine } from '../../../data/syncAdapter';
import { useTour } from '../../../tours/TourContext';
import { beginTourRecordNavigation } from '../../../tours/recordNavigation';

export type CalendarViewMode = 'agenda' | 'day' | 'month';

function getItemDate(item: CalendarItem): string {
  if (item.sourceType === 'task_deadline') return item.deadlineDate;
  if (item.sourceType === 'routine_occurrence') return item.scheduledDate;
  return item.startDate;
}

function getItemTitle(item: CalendarItem): string {
  if (item.sourceType === 'routine_occurrence') return item.routineTitle;
  return item.title;
}

const weekdayLabels: Record<1 | 6 | 7, string[]> = {
  1: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  7: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  6: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
};

export default function PlanCalendarPage() {
  const tour = useTour();
  const liveRegionId = useId();
  const { themeMode } = useShell();
  const palette = colors[themeMode];
  const { workspaceId, user } = useAuth();

  const [viewMode, setViewMode] = useState<CalendarViewMode>('agenda');
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);

  const timezone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }, []);

  // The person's own calendar day: a UTC date would show yesterday during early mornings here.
  const todayDate = getCalendarDateInTimezone(new Date(), timezone);
  const [selectedDateStr, setSelectedDateStr] = useState(todayDate);

  const [weekStart, setWeekStart] = useState<1 | 6 | 7>(1); // 1 = Mon, 7 = Sun, 6 = Sat
  const [sourceTasks, setSourceTasks] = useState(true);
  const [sourceRoutines, setSourceRoutines] = useState(true);
  const [sourceEvents, setSourceEvents] = useState(true);

  // Data states
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [journalIndicators, setJournalIndicators] = useState<Record<string, JournalDateIndicator>>(
    {}
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const announce = (message: string) => {
    setLiveAnnouncement(message);
    toastOutcome(message);
  };

  // Event modal state
  const [isEventModalOpen, setEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventRevision, setEventRevision] = useState<number | undefined>(undefined);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDetails, setEventDetails] = useState('');
  const [eventAllDay, setEventAllDay] = useState(true);
  const [eventStartDate, setEventStartDate] = useState(selectedDateStr);
  const [eventEndDate, setEventEndDate] = useState(() => addCalendarDays(todayDate, 1));
  const [eventStartAt, setEventStartAt] = useState(`${selectedDateStr}T09:00`);
  const [eventEndAt, setEventEndAt] = useState(`${selectedDateStr}T10:00`);
  const [eventTimezone, setEventTimezone] = useState(timezone);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const apiClientRef = useRef<DaynoriApiClient | null>(null);
  const requestIdRef = useRef(0);

  if (!apiClientRef.current) {
    apiClientRef.current = createApiClient({
      baseUrl: '/api',
    });
  }

  // Clear sensitive state on workspace change
  useEffect(() => {
    setItems([]);
    setJournalIndicators({});
    setErrorMessage(null);
  }, [workspaceId]);

  // Calculate visible range based on currentDate
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;

  const visibleRange = useMemo(() => {
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);

    const startRange = new Date(firstDay);
    startRange.setDate(startRange.getDate() - 14);
    const endRange = new Date(lastDay);
    endRange.setDate(endRange.getDate() + 14);

    return {
      startDate: startRange.toISOString().slice(0, 10),
      endDate: endRange.toISOString().slice(0, 10),
    };
  }, [year, month]);

  // Load feed from API with IndexedDB offline fallback
  const loadFeed = useCallback(async () => {
    if (!workspaceId) {
      setItems([]);
      setJournalIndicators({});
      return;
    }
    const currentReqId = ++requestIdRef.current;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const client = apiClientRef.current;
      if (!client) return;

      const feedRes = await client.getCalendarFeed(workspaceId, {
        startDate: visibleRange.startDate,
        endDate: visibleRange.endDate,
        timezone,
        includeTasks: sourceTasks,
        includeRoutines: sourceRoutines,
        includeEvents: sourceEvents,
        includeJournalIndicators: true,
      });

      if (currentReqId !== requestIdRef.current) return;

      if (feedRes.data) {
        setItems(feedRes.data.items);
        setJournalIndicators(feedRes.data.journalIndicators);
      }
    } catch (err: unknown) {
      if (currentReqId !== requestIdRef.current) return;

      // Offline fallback: try reading from IndexedDB
      try {
        if (!user?.id) throw err;
        const { repository: repo } = await openLocalWorkspace({ userId: user.id, workspaceId });

        const [localEvents, localTasks, localOccurrences, localJournals] = await Promise.all([
          sourceEvents
            ? repo.listCalendarEvents(workspaceId, {
                startDate: visibleRange.startDate,
                endDate: visibleRange.endDate,
                includeDeleted: false,
              })
            : Promise.resolve([]),
          sourceTasks ? repo.listTasks(workspaceId) : Promise.resolve([]),
          sourceRoutines
            ? repo.listRoutineOccurrences(
                workspaceId,
                undefined,
                visibleRange.startDate,
                visibleRange.endDate
              )
            : Promise.resolve([]),
          repo.listJournalEntries(workspaceId, { includeDeleted: false }),
        ]);

        if (currentReqId !== requestIdRef.current) {
          await repo.close();
          return;
        }

        const journalDateCounts: Record<string, number> = {};
        for (const j of localJournals) {
          if (!j.deletedAt && !j.isArchived) {
            journalDateCounts[j.entryDate] = (journalDateCounts[j.entryDate] || 0) + 1;
          }
        }
        const journalDates = Object.entries(journalDateCounts).map(([date, count]) => ({
          date,
          count,
        }));

        const readModel = buildCalendarReadModel({
          startDate: visibleRange.startDate,
          endDate: visibleRange.endDate,
          timezone,
          tasks: localTasks.map((t) => ({
            id: t.id,
            workspaceId: t.workspaceId,
            folderId: t.folderId,
            title: t.title,
            priority: t.priority,
            status: t.status,
            deadline: t.deadline,
            tags: t.tags,
          })),
          routines: [],
          routineOccurrences: localOccurrences.map((o) => ({
            id: o.id,
            routineId: o.routineId,
            workspaceId: o.workspaceId,
            scheduledDate: o.scheduledDate,
            plannedInstant: o.plannedInstant,
            timezone: o.timezone,
            status: o.status,
          })),
          events: localEvents.map((e) => ({
            id: e.id,
            workspaceId: e.workspaceId,
            folderId: e.folderId,
            title: e.title,
            details: e.details,
            allDay: e.allDay,
            startDate: e.startDate,
            endDate: e.endDate,
            startAt: e.startAt,
            endAt: e.endAt,
            timezone: e.timezone,
            isArchived: e.isArchived,
            securityScope: e.securityScope,
            createdAt: e.createdAt,
            updatedAt: e.updatedAt,
            deletedAt: e.deletedAt,
            revision: e.serverRevision,
          })),
          journalDates,
        });

        setItems(readModel.items);
        setJournalIndicators(readModel.journalIndicators);
        await repo.close();
      } catch {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to load calendar items');
      }
    } finally {
      if (currentReqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [workspaceId, user, visibleRange, timezone, sourceTasks, sourceRoutines, sourceEvents]);

  useEffect(() => {
    void loadFeed();
    return onWorkspaceChange(() => void loadFeed());
  }, [loadFeed]);

  // Month navigation (safe from 31st rollover)
  const handlePrevMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    setLiveAnnouncement(`Navigated to previous month.`);
  };

  const handleNextMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    setLiveAnnouncement(`Navigated to next month.`);
  };

  const handleTodayJump = () => {
    setCurrentDate(new Date());
    setSelectedDateStr(todayDate);
    setLiveAnnouncement('Jumped to today.');
  };

  const handleStepDay = (days: number) => {
    const next = addCalendarDays(selectedDateStr, days);
    setSelectedDateStr(next);
    setCurrentDate(new Date(Number(next.slice(0, 4)), Number(next.slice(5, 7)) - 1, 1));
    setLiveAnnouncement(formatNoriDate(next, todayDate));
  };

  // Month grid
  const monthWeeks = useMemo(() => {
    return buildMonthGrid({
      year,
      month,
      weekStart,
      todayDate,
      items,
      journalIndicators,
      viewingTimezone: timezone,
    });
  }, [year, month, weekStart, items, journalIndicators, timezone]);

  // Group items by date for agenda view
  const itemsByDate = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of items) {
      const dateKey = getItemDate(item);
      if (!map.has(dateKey)) {
        map.set(dateKey, []);
      }
      map.get(dateKey)!.push(item);
    }

    const sortedDates = Array.from(map.keys()).sort();
    return sortedDates.map((date) => ({
      date,
      items: map.get(date)!,
    }));
  }, [items]);

  // Items for selected day
  const selectedDayItems = useMemo(() => {
    return items.filter((item) => getItemDate(item) === selectedDateStr);
  }, [items, selectedDateStr]);

  // Open modal for new event
  const handleOpenAddEvent = (presetDate?: string) => {
    const date = presetDate || selectedDateStr;

    setEditingEventId(null);
    setEventRevision(undefined);
    setEventTitle('');
    setEventDetails('');
    setEventAllDay(true);
    setEventStartDate(date);
    setEventEndDate(addCalendarDays(date, 1));
    setEventStartAt(`${date}T09:00`);
    setEventEndAt(`${date}T10:00`);
    setEventTimezone(timezone);
    setFormError(null);
    setEventModalOpen(true);
  };

  // Open modal for editing event
  const handleOpenEditEvent = (ev: CalendarPersonalEventItem) => {
    setEditingEventId(ev.id);
    setEventRevision(ev.revision);
    setEventTitle(ev.title);
    setEventDetails(ev.details || '');
    setEventAllDay(ev.allDay);
    setEventStartDate(ev.startDate || getItemDate(ev));
    setEventEndDate(ev.endDate || getItemDate(ev));
    const evTz = ev.timezone || timezone;
    if (ev.startAt) {
      const parts = getCalendarDateTimeParts(new Date(ev.startAt), evTz);
      setEventStartAt(`${parts.date}T${parts.time}`);
    } else {
      setEventStartAt(`${getItemDate(ev)}T09:00`);
    }
    if (ev.endAt) {
      const parts = getCalendarDateTimeParts(new Date(ev.endAt), evTz);
      setEventEndAt(`${parts.date}T${parts.time}`);
    } else {
      setEventEndAt(`${getItemDate(ev)}T10:00`);
    }
    setEventTimezone(evTz);
    setFormError(null);
    setEventModalOpen(true);
  };

  // Save event
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId) return;

    let normalizedTitle = '';
    const [startDatePart, startTimePart] = eventStartAt.split('T');
    const [endDatePart, endTimePart] = eventEndAt.split('T');

    let startAtIso: string | undefined = undefined;
    let endAtIso: string | undefined = undefined;

    if (!eventAllDay) {
      const startResult = checkLocalTimeDisambiguation(
        startDatePart || eventStartDate,
        startTimePart || '09:00',
        eventTimezone
      );
      startAtIso =
        startResult.type === 'exact'
          ? startResult.utcTimestamp
          : startResult.type === 'nonexistent'
            ? startResult.suggestedUtcTimestamp ||
              new Date(
                `${startDatePart || eventStartDate}T${startTimePart || '09:00'}:00.000Z`
              ).toISOString()
            : startResult.earlierUtcTimestamp;

      const endResult = checkLocalTimeDisambiguation(
        endDatePart || eventStartDate,
        endTimePart || '10:00',
        eventTimezone
      );
      endAtIso =
        endResult.type === 'exact'
          ? endResult.utcTimestamp
          : endResult.type === 'nonexistent'
            ? endResult.suggestedUtcTimestamp ||
              new Date(
                `${endDatePart || eventStartDate}T${endTimePart || '10:00'}:00.000Z`
              ).toISOString()
            : endResult.earlierUtcTimestamp;
    }

    try {
      normalizedTitle = validateCalendarEventTitle(eventTitle);
      validateCalendarEventInterval({
        title: normalizedTitle,
        allDay: eventAllDay,
        startDate: eventAllDay ? eventStartDate : undefined,
        endDate: eventAllDay ? eventEndDate : undefined,
        startAt: startAtIso,
        endAt: endAtIso,
        timezone: eventTimezone,
      });
    } catch (valErr: unknown) {
      setFormError(valErr instanceof Error ? valErr.message : String(valErr));
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      const client = apiClientRef.current;
      if (!client) throw new Error('API client unavailable');

      const engine = getActiveWebSyncEngine();
      const namespace = engine?.getAccountNamespace();
      if (engine && namespace?.userId === user?.id && namespace?.workspaceId === workspaceId) {
        const now = new Date().toISOString();
        const existing = editingEventId
          ? items.find((item) => item.sourceType === 'calendar_event' && item.id === editingEventId)
          : null;
        await engine.saveCalendarEvent({
          id: editingEventId ?? tour.getPracticeCreationId('calendar_event') ?? crypto.randomUUID(),
          workspaceId,
          folderId: null,
          title: normalizedTitle,
          details: eventDetails || null,
          allDay: eventAllDay,
          startDate: eventAllDay ? eventStartDate : null,
          endDate: eventAllDay ? eventEndDate : null,
          startAt: startAtIso ?? null,
          endAt: endAtIso ?? null,
          timezone: eventTimezone,
          isArchived: false,
          securityScope: 'standard',
          serverRevision: editingEventId ? (eventRevision ?? 1) : 0,
          createdAt:
            existing && 'createdAt' in existing && typeof existing.createdAt === 'string'
              ? existing.createdAt
              : now,
          updatedAt: now,
          deletedAt: null,
        });
        announce('Event saved on this device.');
        await engine.syncNow();
      } else if (editingEventId) {
        await client.updateCalendarEvent(workspaceId, editingEventId, {
          title: normalizedTitle,
          details: eventDetails || null,
          allDay: eventAllDay,
          startDate: eventAllDay ? eventStartDate : undefined,
          endDate: eventAllDay ? eventEndDate : undefined,
          startAt: startAtIso,
          endAt: endAtIso,
          timezone: eventTimezone,
          expectedRevision: eventRevision,
        });
        announce(`Event "${normalizedTitle}" updated.`);
      } else {
        await client.createCalendarEvent(workspaceId, {
          title: normalizedTitle,
          details: eventDetails || null,
          allDay: eventAllDay,
          startDate: eventAllDay ? eventStartDate : undefined,
          endDate: eventAllDay ? eventEndDate : undefined,
          startAt: startAtIso,
          endAt: endAtIso,
          timezone: eventTimezone,
        });
        announce(`Event "${normalizedTitle}" scheduled.`);
      }

      setEventModalOpen(false);
      await loadFeed();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to save calendar event');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete event
  const handleDeleteEvent = async (id: string, title: string) => {
    if (!workspaceId) return;
    if (!confirm(`Are you sure you want to delete "${title}"?`)) return;

    try {
      const client = apiClientRef.current;
      if (!client) throw new Error('API client unavailable');

      await client.deleteCalendarEvent(workspaceId, id);
      announce(`Event "${title}" deleted.`);
      await loadFeed();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to delete event');
    }
  };

  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  // The current month's agenda starts today; earlier days stay reachable in Day and Month.
  const isCurrentMonth = todayDate.startsWith(`${year}-${String(month).padStart(2, '0')}`);
  const agendaDays = isCurrentMonth
    ? itemsByDate.filter(({ date }) => date >= todayDate)
    : itemsByDate;

  const renderItems = (rows: CalendarItem[]) =>
    rows.map((item) => (
      <CalendarItemRow
        key={item.id}
        item={item}
        timezone={timezone}
        onEditEvent={handleOpenEditEvent}
        onDeleteEvent={handleDeleteEvent}
      />
    ));

  const selectedDay =
    selectedDayItems.length > 0 ? (
      <div className="dn-surface">{renderItems(selectedDayItems)}</div>
    ) : (
      <p className="dn-empty">Nothing scheduled.</p>
    );

  return (
    <div className="dn-page">
      {/* Live Region for Screen Readers */}
      <div id={liveRegionId} aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

      <div className="dn-page-head">
        <h1>Calendar</h1>
        <div className="dn-page-actions">
          <Link href="/plan" className="dn-icon-button" aria-label="Back to Plan">
            <Icon name="clipboard" size={22} />
          </Link>
          <Button variant="primary" themeMode={themeMode} onClick={() => handleOpenAddEvent()}>
            Add event
          </Button>
        </div>
      </div>

      <div className="dn-tab-bar">
        <div role="group" aria-label="Calendar view type" className="dn-tabs">
          {(
            [
              { mode: 'agenda', label: 'Agenda' },
              { mode: 'day', label: 'Day' },
              { mode: 'month', label: 'Month' },
            ] as const
          ).map(({ mode, label }) => (
            <button
              key={mode}
              type="button"
              id={`view-${mode}-btn`}
              aria-pressed={viewMode === mode}
              onClick={() => setViewMode(mode)}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="dn-icon-button"
          aria-label="Calendar options"
          aria-expanded={isOptionsOpen}
          aria-controls="calendar-options"
          onClick={() => setIsOptionsOpen((open) => !open)}
        >
          <Icon name="sliders" size={20} />
        </button>
      </div>

      {isOptionsOpen ? (
        <div id="calendar-options" className="dn-filters">
          <label>
            Week starts on
            <select
              value={weekStart}
              onChange={(e) => setWeekStart(Number(e.target.value) as 1 | 6 | 7)}
            >
              <option value={1}>Monday</option>
              <option value={7}>Sunday</option>
              <option value={6}>Saturday</option>
            </select>
          </label>
          <div role="group" aria-label="Show on calendar" className="dn-check-group">
            {(
              [
                { label: 'Tasks', checked: sourceTasks, set: setSourceTasks },
                { label: 'Routines', checked: sourceRoutines, set: setSourceRoutines },
                { label: 'Events', checked: sourceEvents, set: setSourceEvents },
              ] as const
            ).map(({ label, checked, set }) => (
              <label key={label}>
                <input type="checkbox" checked={checked} onChange={(e) => set(e.target.checked)} />
                {label}
              </label>
            ))}
          </div>
        </div>
      ) : null}

      <div className="dn-date-bar">
        <h2>
          {viewMode === 'day'
            ? formatNoriDate(selectedDateStr, todayDate)
            : `${monthNames[month - 1]} ${year}`}
        </h2>
        <button type="button" className="dn-text-button" onClick={handleTodayJump}>
          Today
        </button>
        <button
          type="button"
          className="dn-icon-button"
          aria-label={viewMode === 'day' ? 'Previous day' : 'Previous month'}
          onClick={viewMode === 'day' ? () => handleStepDay(-1) : handlePrevMonth}
        >
          <Icon name="chevron-left" size={20} />
        </button>
        <button
          type="button"
          className="dn-icon-button"
          aria-label={viewMode === 'day' ? 'Next day' : 'Next month'}
          onClick={viewMode === 'day' ? () => handleStepDay(1) : handleNextMonth}
        >
          <Icon name="chevron-right" size={20} />
        </button>
      </div>

      {errorMessage ? (
        <div style={{ marginBottom: `${spacing.md}px` }}>
          <Feedback severity="danger" message={errorMessage} />
        </div>
      ) : null}

      {viewMode === 'agenda' ? (
        <div role="feed" aria-label="Calendar agenda items" className="dn-sections">
          {agendaDays.length === 0 ? (
            isLoading ? (
              <LoadingRows label="Loading your calendar" />
            ) : (
              <p className="dn-empty">Nothing coming up.</p>
            )
          ) : (
            agendaDays.map(({ date, items: dayItems }) => (
              <section key={date} aria-labelledby={`date-heading-${date}`}>
                <div className="dn-section-head">
                  <h2 id={`date-heading-${date}`}>{formatNoriDate(date, todayDate)}</h2>
                  {journalIndicators[date]?.hasEntry ? <span>Journal written</span> : null}
                </div>
                <div className="dn-surface">{renderItems(dayItems)}</div>
              </section>
            ))
          )}
        </div>
      ) : null}

      {viewMode === 'day' ? selectedDay : null}

      {/* 3. Month Grid View */}
      {viewMode === 'month' && (
        <>
          <div
            role="grid"
            aria-label={`Calendar grid for ${monthNames[month - 1]} ${year}`}
            className="daynori-calendar-month-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
              gap: '4px',
              textAlign: 'center',
              minWidth: 0,
            }}
          >
            {/* Weekday column headers */}
            {weekdayLabels[weekStart].map((label) => (
              <div
                key={label}
                role="columnheader"
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: palette.text.secondary,
                  padding: `${spacing.xs}px 0`,
                }}
              >
                {label}
              </div>
            ))}

            {/* Grid days */}
            {monthWeeks
              .flatMap((w) => w.cells)
              .map((cell) => {
                const isSelected = selectedDateStr === cell.date;

                return (
                  <button
                    key={cell.date}
                    type="button"
                    role="gridcell"
                    aria-selected={isSelected}
                    aria-label={`${cell.date}${cell.items.length > 0 ? ` with ${cell.items.length} items` : ''}${cell.journalIndicator?.hasEntry ? ' has journal entry' : ''}`}
                    onClick={() => setSelectedDateStr(cell.date)}
                    style={{
                      minHeight: '64px',
                      padding: '4px',
                      borderRadius: `${radii.sm}px`,
                      border: isSelected
                        ? `2px solid ${palette.action.primary}`
                        : `1px solid ${palette.border.subtle}`,
                      backgroundColor: isSelected
                        ? palette.surfaceRaised
                        : cell.isCurrentMonth
                          ? palette.surface
                          : palette.surfaceRaised,
                      opacity: cell.isCurrentMonth ? 1 : 0.45,
                      color: palette.text.primary,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '13px',
                        fontWeight: cell.isToday ? 800 : isSelected ? 700 : 500,
                        color: cell.isToday ? palette.action.primary : palette.text.primary,
                      }}
                    >
                      {cell.dayNumber}
                    </span>

                    {/* Badges / dots container */}
                    <div
                      style={{
                        display: 'flex',
                        gap: '3px',
                        marginTop: '4px',
                        flexWrap: 'wrap',
                        justifyContent: 'center',
                      }}
                    >
                      {cell.items.slice(0, 3).map((item) => (
                        <span
                          key={item.id}
                          title={`${item.sourceType}: ${getItemTitle(item)}`}
                          style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            backgroundColor:
                              item.sourceType === 'task_deadline'
                                ? '#ef4444'
                                : item.sourceType === 'routine_occurrence'
                                  ? '#3b82f6'
                                  : '#10b981',
                          }}
                        />
                      ))}
                      {/* Privacy invariant: indicator dot only */}
                      {cell.journalIndicator?.hasEntry && (
                        <span
                          title="Journal entry recorded"
                          style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            backgroundColor: '#8b5cf6',
                          }}
                        />
                      )}
                    </div>

                    {cell.items.length > 3 && (
                      <span
                        style={{
                          fontSize: '10px',
                          color: palette.text.secondary,
                          marginTop: '2px',
                        }}
                      >
                        +{cell.items.length - 3}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>

          <div className="dn-section-head" style={{ marginTop: `${spacing.lg}px` }}>
            <h2>{formatNoriDate(selectedDateStr, todayDate)}</h2>
          </div>
          {selectedDay}
        </>
      )}

      {/* Add / Edit Personal Calendar Event Modal */}
      <Dialog
        isOpen={isEventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title={editingEventId ? 'Edit Event' : 'Schedule Personal Event'}
        description="Add a standalone calendar event to your workspace schedule."
        themeMode={themeMode}
      >
        <form
          onSubmit={handleSaveEvent}
          style={{ display: 'flex', flexDirection: 'column', gap: `${spacing.base}px` }}
        >
          {formError && (
            <div
              role="alert"
              style={{
                padding: '8px 12px',
                backgroundColor: '#fee2e2',
                color: '#991b1b',
                borderRadius: `${radii.sm}px`,
                fontSize: '13px',
              }}
            >
              {formError}
            </div>
          )}

          <TextField
            id="event-title-input"
            label="Event Title"
            placeholder="e.g. Design Architecture Review"
            value={eventTitle}
            onChange={(e) => setEventTitle(e.target.value)}
            themeMode={themeMode}
            autoFocus
            required
          />

          <div>
            <label
              htmlFor="event-details-input"
              style={{
                display: 'block',
                fontSize: '13px',
                fontWeight: 600,
                color: palette.text.primary,
                marginBottom: '4px',
              }}
            >
              Details / Notes (Optional)
            </label>
            <textarea
              id="event-details-input"
              rows={3}
              value={eventDetails}
              onChange={(e) => setEventDetails(e.target.value)}
              placeholder="Add optional notes, links, or agenda..."
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: `${radii.sm}px`,
                border: `1px solid ${palette.border.subtle}`,
                backgroundColor: palette.surface,
                color: palette.text.primary,
                fontSize: '13px',
                boxSizing: 'border-box',
                fontFamily: 'inherit',
              }}
            />
          </div>

          {/* All Day Toggle */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13px',
              fontWeight: 600,
              color: palette.text.primary,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              id="event-allday-checkbox"
              checked={eventAllDay}
              onChange={(e) => setEventAllDay(e.target.checked)}
            />
            All-Day Event (Uses exclusive end date)
          </label>

          {/* All-Day Inputs */}
          {eventAllDay ? (
            <div
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: `${spacing.sm}px` }}
            >
              <TextField
                id="event-start-date"
                label="Start Date"
                type="date"
                value={eventStartDate}
                onChange={(e) => setEventStartDate(e.target.value)}
                themeMode={themeMode}
                required
              />
              <TextField
                id="event-end-date"
                label="End Date (Exclusive)"
                type="date"
                value={eventEndDate}
                onChange={(e) => setEventEndDate(e.target.value)}
                themeMode={themeMode}
                required
              />
            </div>
          ) : (
            /* Timed Inputs */
            <div style={{ display: 'flex', flexDirection: 'column', gap: `${spacing.sm}px` }}>
              <div
                style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: `${spacing.sm}px` }}
              >
                <TextField
                  id="event-start-at"
                  label="Start Time"
                  type="datetime-local"
                  value={eventStartAt}
                  onChange={(e) => setEventStartAt(e.target.value)}
                  themeMode={themeMode}
                  required
                />
                <TextField
                  id="event-end-at"
                  label="End Time"
                  type="datetime-local"
                  value={eventEndAt}
                  onChange={(e) => setEventEndAt(e.target.value)}
                  themeMode={themeMode}
                  required
                />
              </div>
              <TextField
                id="event-timezone"
                label="Timezone (IANA)"
                value={eventTimezone}
                onChange={(e) => setEventTimezone(e.target.value)}
                themeMode={themeMode}
                required
              />
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: `${spacing.sm}px`,
              marginTop: `${spacing.sm}px`,
            }}
          >
            <Button
              type="button"
              variant="secondary"
              themeMode={themeMode}
              onClick={() => setEventModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              themeMode={themeMode}
              disabled={isSubmitting}
              data-tour-target="calendar.event.save"
            >
              {isSubmitting ? 'Saving...' : editingEventId ? 'Save Changes' : 'Schedule Event'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

interface CalendarItemRowProps {
  item: CalendarItem;
  timezone: string;
  onEditEvent: (ev: CalendarPersonalEventItem) => void;
  onDeleteEvent: (id: string, title: string) => void;
}

function CalendarItemRow({ item, timezone, onEditEvent, onDeleteEvent }: CalendarItemRowProps) {
  const tour = useTour();
  const { user, workspaceId } = useAuth();
  const beginProjection = (entityId: string, entityType: 'task' | 'routine') => {
    if (user?.id && workspaceId)
      beginTourRecordNavigation({
        accountUserId: user.id,
        workspaceId,
        entityId,
        entityType,
        source: 'calendar',
        report: tour.captureEvidence(entityId),
      });
  };
  const isTask = item.sourceType === 'task_deadline';
  const isRoutine = item.sourceType === 'routine_occurrence';
  const isPersonal = item.sourceType === 'calendar_event';
  const kind = isTask ? 'Task' : isRoutine ? 'Routine' : 'Event';

  const clock = (instant: string) =>
    new Date(instant).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: timezone,
    });
  let timeStr = 'All day';
  if (isPersonal) {
    const p = item as CalendarPersonalEventItem;
    if (!p.allDay && p.startAt) timeStr = clock(p.startAt);
  } else {
    const isDone =
      (item.sourceType === 'task_deadline' && item.status === 'completed') ||
      (item.sourceType === 'routine_occurrence' && item.status === 'done');
    const at =
      item.sourceType === 'task_deadline'
        ? item.deadlineTime
        : item.sourceType === 'routine_occurrence'
          ? item.plannedInstant
          : null;
    timeStr = isDone ? 'Done' : at ? clock(at) : isTask ? 'Due' : 'Routine';
  }

  const title = getItemTitle(item);

  const icon = isTask ? 'check-circle' : isRoutine ? 'repeat' : 'calendar';

  return (
    <article aria-label={`${title} (${kind})`} className="dn-row">
      <Icon name={icon} size={20} color="var(--dn-action)" />
      {isPersonal ? (
        <button
          type="button"
          className="dn-row-title dn-link-title"
          aria-label={`Edit ${title}`}
          onClick={() => onEditEvent(item as CalendarPersonalEventItem)}
        >
          {title}
        </button>
      ) : (
        <Link
          href={
            isTask
              ? `/plan?taskId=${(item as { taskId: string }).taskId}`
              : `/?routineId=${(item as { routineId: string }).routineId}`
          }
          className="dn-row-title"
          data-tour-target="calendar.projection.open"
          onClick={() =>
            isTask
              ? beginProjection((item as { taskId: string }).taskId, 'task')
              : beginProjection((item as { routineId: string }).routineId, 'routine')
          }
        >
          {title}
        </Link>
      )}
      <span className="dn-row-meta">{timeStr}</span>
      {isPersonal ? (
        <button
          type="button"
          className="dn-icon-button"
          aria-label={`Delete ${title}`}
          onClick={() => onDeleteEvent(item.id, title)}
        >
          <Icon name="trash" size={18} />
        </button>
      ) : null}
    </article>
  );
}
