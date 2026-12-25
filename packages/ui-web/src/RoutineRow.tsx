import React, { useId, useState } from 'react';
import { Icon } from './Icon.js';
import {
  colors,
  radii,
  spacing,
  touchTargets,
  typography,
  type ThemeMode,
} from '@daynori/design-tokens';
import { type RoutineFrequency, type Weekday, type RoutineOccurrenceStatus } from '@daynori/domain';

export interface RoutineRowItem {
  id: string;
  title: string;
  details?: string | null;
  frequency: RoutineFrequency;
  weekdays: Weekday[];
  timezone: string;
  scheduledTime?: string | null;
  isPaused?: boolean;
  isArchived?: boolean;
}

export interface RoutineRowOccurrence {
  id: string;
  routineId: string;
  scheduledDate: string;
  status: RoutineOccurrenceStatus;
  completedAt?: string | null;
}

export interface RoutineRowProps {
  routine: RoutineRowItem;
  occurrence?: RoutineRowOccurrence | null;
  viewingDate: string;
  themeMode?: ThemeMode;
  onComplete?: (occurrenceId: string) => void;
  onSkip?: (occurrenceId: string) => void;
  onReopen?: (occurrenceId: string) => void;
  onEdit?: (routineId: string) => void;
  onViewHistory?: (routineId: string) => void;
  onTogglePause?: (routineId: string) => void;
  readOnly?: boolean;
}

const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatScheduledTime(time: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(`2000-01-01T${time.slice(0, 5)}:00Z`));
}

/** One line per routine. Everything except checking it off waits behind the options button. */
export const RoutineRow: React.FC<RoutineRowProps> = ({
  routine,
  occurrence,
  viewingDate,
  themeMode = 'light',
  onComplete,
  onSkip,
  onReopen,
  onEdit,
  onViewHistory,
  onTogglePause,
  readOnly = false,
}) => {
  const palette = colors[themeMode];
  const [isExpanded, setIsExpanded] = useState(false);
  const actionsId = useId();
  const status: RoutineOccurrenceStatus = occurrence?.status || 'pending';
  const isDone = status === 'done';
  const isSkipped = status === 'skipped';
  const isPaused = Boolean(routine.isPaused);

  const meta = [
    routine.scheduledTime ? formatScheduledTime(routine.scheduledTime) : null,
    routine.frequency === 'daily'
      ? 'Every day'
      : routine.weekdays.map((d) => WEEKDAY_NAMES[d - 1]).join(', '),
    isPaused ? 'Paused' : isSkipped ? 'Skipped today' : null,
  ].filter(Boolean);

  const actionStyle: React.CSSProperties = {
    minHeight: `${touchTargets.webMin}px`,
    padding: 0,
    border: 'none',
    background: 'none',
    color: palette.action.primary,
    font: 'inherit',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
  };

  return (
    <div
      role="listitem"
      data-routine-id={routine.id}
      data-occurrence-id={occurrence?.id}
      data-status={status}
      style={{ borderBottom: `1px solid ${palette.border.subtle}` }}
    >
      <div style={{ display: 'flex', alignItems: 'center', minHeight: '56px' }}>
        {!readOnly && occurrence && !isPaused ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={isDone}
            data-tour-target={isDone ? 'routine.occurrence.undo' : 'routine.occurrence.action'}
            aria-label={
              isDone
                ? `Mark routine "${routine.title}" as pending`
                : `Mark routine "${routine.title}" as done for ${viewingDate}`
            }
            onClick={() => (isDone ? onReopen?.(occurrence.id) : onComplete?.(occurrence.id))}
            style={{
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
              width: '52px',
              minHeight: '52px',
              padding: 0,
              border: 'none',
              background: 'none',
              cursor: 'pointer',
            }}
          >
            <span
              style={{
                display: 'grid',
                placeItems: 'center',
                width: '24px',
                height: '24px',
                boxSizing: 'border-box',
                borderRadius: `${radii.pill}px`,
                border: `2px solid ${isDone ? palette.action.primary : palette.border.strong}`,
                backgroundColor: isDone ? palette.action.primary : 'transparent',
                color: palette.action.label,
              }}
            >
              {isDone ? <Icon name="check" size={16} /> : null}
            </span>
          </button>
        ) : (
          <span style={{ width: `${spacing.base}px`, flexShrink: 0 }} />
        )}

        <div style={{ flex: 1, minWidth: 0, padding: `${spacing.sm}px 0` }}>
          <div
            style={{
              fontSize: `${typography.webScale.body}px`,
              fontWeight: 500,
              lineHeight: 1.35,
              color: isDone || isPaused ? palette.text.secondary : palette.text.primary,
              textDecoration: isDone ? 'line-through' : 'none',
              overflowWrap: 'anywhere',
            }}
          >
            {routine.title}
          </div>
          <div style={{ fontSize: '14px', color: palette.text.secondary }}>{meta.join(' · ')}</div>
          {routine.details ? (
            <div style={{ fontSize: '14px', color: palette.text.secondary }}>{routine.details}</div>
          ) : null}
        </div>

        {!readOnly ? (
          <button
            type="button"
            aria-label={`Options for "${routine.title}"`}
            aria-expanded={isExpanded}
            aria-controls={actionsId}
            onClick={() => setIsExpanded((open) => !open)}
            style={{
              ...actionStyle,
              width: '52px',
              minHeight: '52px',
              flexShrink: 0,
              color: palette.text.secondary,
            }}
          >
            <Icon name={isExpanded ? 'chevron-up' : 'chevron-down'} size={18} />
          </button>
        ) : null}
      </div>

      {!readOnly && isExpanded ? (
        <div
          id={actionsId}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: `0 ${spacing.lg}px`,
            padding: `0 ${spacing.base}px ${spacing.xs}px 52px`,
          }}
        >
          {occurrence && !isPaused && !isSkipped ? (
            <button
              type="button"
              aria-label={`Skip routine "${routine.title}" for ${viewingDate}`}
              onClick={() => onSkip?.(occurrence.id)}
              style={actionStyle}
            >
              Skip today
            </button>
          ) : null}
          {occurrence && isSkipped ? (
            <button
              type="button"
              data-tour-target="routine.occurrence.undo"
              aria-label={`Reopen routine "${routine.title}" for ${viewingDate}`}
              onClick={() => onReopen?.(occurrence.id)}
              style={actionStyle}
            >
              Undo skip
            </button>
          ) : null}
          {onEdit ? (
            <button
              type="button"
              data-tour-target="plan.routine.practice"
              aria-label={`Edit routine "${routine.title}"`}
              onClick={() => onEdit(routine.id)}
              style={actionStyle}
            >
              Edit
            </button>
          ) : null}
          {onViewHistory ? (
            <button
              type="button"
              aria-label={`View history for "${routine.title}"`}
              onClick={() => onViewHistory(routine.id)}
              style={actionStyle}
            >
              History
            </button>
          ) : null}
          {onTogglePause ? (
            <button
              type="button"
              aria-label={
                isPaused ? `Resume routine "${routine.title}"` : `Pause routine "${routine.title}"`
              }
              onClick={() => onTogglePause(routine.id)}
              style={actionStyle}
            >
              {isPaused ? 'Resume' : 'Pause'}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
