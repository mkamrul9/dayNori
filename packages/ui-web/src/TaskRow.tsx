import { Icon } from './Icon.js';
import React from 'react';
import {
  colors,
  radii,
  spacing,
  touchTargets,
  typography,
  type ThemeMode,
} from '@daynori/design-tokens';
import {
  type TaskPriority,
  type TaskStatus,
  type TaskDeadline,
  formatTaskDeadlineExplanation,
} from '@daynori/domain';

export interface TaskRowProps {
  id: string;
  title: string;
  details?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  deadline: TaskDeadline;
  folderName?: string;
  tags?: string[];
  subtaskCount?: { completed: number; total: number };
  depth?: number;
  isSelected?: boolean;
  themeMode?: ThemeMode;
  userTimezone?: string;
  onToggleComplete?: (id: string) => void;
  onSelect?: (id: string, selected: boolean) => void;
  onClick?: (id: string) => void;
  readOnly?: boolean;
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  urgent: 'Urgent',
  high: 'High',
  normal: 'Normal',
  low: 'Low',
};

export const TaskRow: React.FC<TaskRowProps> = ({
  id,
  title,
  priority,
  status,
  deadline,
  folderName,
  tags = [],
  subtaskCount,
  depth = 1,
  isSelected = false,
  themeMode = 'light',
  userTimezone = 'UTC',
  onToggleComplete,
  onSelect,
  onClick,
  readOnly = false,
}) => {
  const palette = colors[themeMode];
  const isCompleted = status === 'completed';

  const deadlineExp = formatTaskDeadlineExplanation(deadline, userTimezone);

  // Only priorities that change what to do next are worth a word on the row.
  const priorityLabel = PRIORITY_LABELS[priority];
  const isLate = deadlineExp.isOverdue && !isCompleted;
  const meta: Array<{ text: string; isAlert?: boolean }> = [];
  if (deadline.type !== 'none') {
    meta.push({
      text: isLate
        ? deadlineExp.overdueText || deadlineExp.label
        : deadlineExp.label.replace(/^Due (Today|Tomorrow) \(.*\)$/, '$1'),
      isAlert: isLate,
    });
  }
  if (deadlineExp.timezoneNote) meta.push({ text: deadlineExp.timezoneNote });
  if (!isCompleted && (priority === 'urgent' || priority === 'high')) {
    meta.push({ text: priorityLabel, isAlert: priority === 'urgent' });
  }
  if (folderName) meta.push({ text: folderName });
  if (subtaskCount && subtaskCount.total > 0) {
    meta.push({ text: `${subtaskCount.completed} of ${subtaskCount.total} steps` });
  }
  if (tags.length > 0) meta.push({ text: tags.map((tag) => `#${tag}`).join(' ') });
  const indentPadding = (depth - 1) * 24;

  return (
    <div
      role="listitem"
      data-task-id={id}
      style={{
        display: 'flex',
        alignItems: 'center',
        padding: `${spacing.sm}px ${spacing.base}px`,
        paddingLeft: `${spacing.base + indentPadding}px`,
        borderBottom: `1px solid ${palette.border.subtle}`,
        backgroundColor: isSelected
          ? themeMode === 'dark'
            ? 'rgba(59, 130, 246, 0.15)'
            : 'rgba(59, 130, 246, 0.08)'
          : palette.surface,
        gap: `${spacing.sm}px`,
        transition: 'background-color 0.15s ease',
        minHeight: '56px',
        boxSizing: 'border-box',
        cursor: onClick ? 'pointer' : 'default',
      }}
      onClick={(e) => {
        // Prevent clicking checkbox from triggering row open
        const target = e.target as HTMLElement;
        if (target.tagName.toLowerCase() === 'input' || target.closest('button')) {
          return;
        }
        if (onClick) onClick(id);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          const target = e.target as HTMLElement;
          if (target.tagName.toLowerCase() !== 'input' && onClick) {
            e.preventDefault();
            onClick(id);
          }
        }
      }}
      tabIndex={onClick ? 0 : undefined}
      aria-label={`Task: ${title}, priority ${priorityLabel}, ${isCompleted ? 'Completed' : 'Incomplete'}`}
    >
      {/* Bulk Select Checkbox */}
      {onSelect && (
        <input
          type="checkbox"
          checked={isSelected}
          onChange={(e) => onSelect(id, e.target.checked)}
          aria-label={`Select task "${title}" for bulk actions`}
          style={{
            width: '18px',
            height: '18px',
            cursor: 'pointer',
            accentColor: palette.action.primary,
          }}
          onClick={(e) => e.stopPropagation()}
        />
      )}

      {/* Completion Toggle Checkbox */}
      <button
        type="button"
        disabled={readOnly}
        onClick={(e) => {
          e.stopPropagation();
          if (onToggleComplete) onToggleComplete(id);
        }}
        aria-label={isCompleted ? `Reopen task "${title}"` : `Mark task "${title}" as completed`}
        style={{
          display: 'grid',
          placeItems: 'center',
          width: `${touchTargets.webMin}px`,
          height: `${touchTargets.webMin}px`,
          margin: '-6px 0 -6px -10px',
          padding: 0,
          border: 'none',
          background: 'none',
          cursor: readOnly ? 'default' : 'pointer',
          flexShrink: 0,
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
            border: `2px solid ${isCompleted ? palette.action.primary : palette.border.strong}`,
            backgroundColor: isCompleted ? palette.action.primary : 'transparent',
            color: palette.action.label,
          }}
        >
          {isCompleted ? <Icon name="check" size={16} /> : null}
        </span>
      </button>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: `${typography.webScale.body}px`,
            fontWeight: 500,
            lineHeight: 1.35,
            color: isCompleted ? palette.text.secondary : palette.text.primary,
            textDecoration: isCompleted ? 'line-through' : 'none',
            overflowWrap: 'anywhere',
          }}
        >
          {title}
        </div>
        {meta.length > 0 ? (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0 12px',
              fontSize: '14px',
              color: palette.text.secondary,
            }}
          >
            {meta.map((entry) => (
              <span
                key={entry.text}
                style={
                  entry.isAlert ? { color: palette.status.danger, fontWeight: 600 } : undefined
                }
              >
                {entry.text}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
};
