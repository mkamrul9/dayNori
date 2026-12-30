'use client';

import { Icon } from '@daynori/ui-web';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { colors, radii, spacing, touchTargets, typography } from '@daynori/design-tokens';
import {
  Button,
  Card,
  Feedback,
  EmptyState,
  ExpenseCaptureDialog,
  ExpenseReportView,
  ExpenseBudgetView,
  type FeedbackSeverity,
} from '@daynori/ui-web';
import type {
  ExpenseCategory,
  ExpenseItem,
  ExpenseBudget,
  CurrencyMonthlySummary,
  ExpenseKind,
} from '@daynori/contracts';
import { defaultCurrencyForTimezone } from '@daynori/domain';
import { useAuth } from '../../components/AuthContext';
import { useCreateRequest } from '../../navigation/createRequest';
import { useShell } from '../../components/ShellContext';
import { toast } from '../../feedback/toast';
import { createWebApiClient } from '../../data/webApiClient';
import { useServiceCapabilities } from '../../config/capabilities';

type ExpenseCaptureDraft = {
  kind?: ExpenseKind;
  amount?: string;
  currency?: string;
  transactionDate?: string;
  categoryId?: string | null;
  paymentLabel?: string | null;
  note?: string | null;
  receiptFileId?: string | null;
  originalExpenseId?: string | null;
  timezone?: string;
};

function parseExpenseKindFilter(value: string): ExpenseKind | undefined {
  if (value === 'expense' || value === 'income' || value === 'refund') return value;
  return undefined;
}

function parseExpenseCaptureDraft(raw: unknown): ExpenseCaptureDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const kind =
    o.kind === 'expense' || o.kind === 'income' || o.kind === 'refund' ? o.kind : undefined;
  const draft: ExpenseCaptureDraft = {
    kind,
    amount: typeof o.amount === 'string' ? o.amount : undefined,
    currency: typeof o.currency === 'string' ? o.currency : undefined,
    transactionDate: typeof o.transactionDate === 'string' ? o.transactionDate : undefined,
    categoryId:
      typeof o.categoryId === 'string' || o.categoryId === null
        ? (o.categoryId as string | null)
        : undefined,
    paymentLabel:
      typeof o.paymentLabel === 'string' || o.paymentLabel === null
        ? (o.paymentLabel as string | null)
        : undefined,
    note: typeof o.note === 'string' || o.note === null ? (o.note as string | null) : undefined,
    receiptFileId:
      typeof o.receiptFileId === 'string' || o.receiptFileId === null
        ? (o.receiptFileId as string | null)
        : undefined,
    originalExpenseId:
      typeof o.originalExpenseId === 'string' || o.originalExpenseId === null
        ? (o.originalExpenseId as string | null)
        : undefined,
    timezone: typeof o.timezone === 'string' ? o.timezone : undefined,
  };
  return draft;
}

const MONTH_NAMES = [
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

export default function ExpensesPage() {
  const { workspaceId, isAuthenticated, preferences, savePreferences } = useAuth();
  const { themeMode } = useShell();
  const palette = colors[themeMode] || colors.light;

  const capabilities = useServiceCapabilities();
  const now = useMemo(() => new Date(), []);
  const [currentYear, setCurrentYear] = useState<number>(now.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(now.getMonth() + 1);

  const periodString = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

  const [activeTab, setActiveTab] = useState<'transactions' | 'report' | 'budgets'>('transactions');
  const [isCaptureOpen, setIsCaptureOpen] = useState<boolean>(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);

  useCreateRequest('expense', () => {
    setEditingExpense(null);
    setIsCaptureOpen(true);
  });

  const [transactions, setTransactions] = useState<ExpenseItem[]>([]);
  // The last currency used; before the first record, the one spent where the person is.
  const usualCurrency =
    transactions[0]?.currency ??
    defaultCurrencyForTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [budgets, setBudgets] = useState<ExpenseBudget[]>([]);
  const [monthlySummaries, setMonthlySummaries] = useState<CurrencyMonthlySummary[]>([]);
  const [availableReceipts, setAvailableReceipts] = useState<
    Array<{ id: string; fileName: string }>
  >([]);
  const [eligibleOriginalExpenses, setEligibleOriginalExpenses] = useState<ExpenseItem[]>([]);

  const [paginationCursor, setPaginationCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);

  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('');
  const [selectedKindFilter, setSelectedKindFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ severity: FeedbackSeverity; message: string } | null>(
    null
  );

  const draftStorageKey = workspaceId ? `daynori_expense_draft_${workspaceId}` : null;
  const [createDraft, setCreateDraft] = useState<ExpenseCaptureDraft | null>(null);
  // One object per opening: a new one on every render would reset what is being typed.
  const captureValues = useMemo(
    () =>
      editingExpense
        ? {
            kind: editingExpense.kind,
            amount: editingExpense.amountFormatted,
            currency: editingExpense.currency,
            transactionDate: editingExpense.transactionDate,
            categoryId: editingExpense.categoryId,
            paymentLabel: editingExpense.paymentLabel,
            note: editingExpense.note,
            receiptFileId: editingExpense.receiptFileId,
            originalExpenseId: editingExpense.originalExpenseId,
            timezone: editingExpense.timezone,
          }
        : createDraft || undefined,
    [editingExpense, createDraft]
  );

  useEffect(() => {
    if (typeof window !== 'undefined' && draftStorageKey) {
      try {
        const saved = localStorage.getItem(draftStorageKey);
        if (saved) {
          setCreateDraft(parseExpenseCaptureDraft(JSON.parse(saved)));
        }
      } catch (err: unknown) {
        // Corrupted or unavailable draft storage — discard without exposing payload.
        setCreateDraft(null);
        void err;
      }
    }
  }, [draftStorageKey]);

  const apiClient = useMemo(() => {
    return createWebApiClient();
  }, []);

  // Load all expense data for current month & workspace
  const loadExpenseData = useCallback(async () => {
    if (!workspaceId || !isAuthenticated) return;
    setIsLoading(true);
    setFeedback(null);

    try {
      // 1. Categories
      const catRes = await apiClient.listExpenseCategories(workspaceId);
      setCategories(catRes.data);

      // 2. Transactions for current month - true end of month calculation
      const startOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
      const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
      const endOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

      const txRes = await apiClient.listExpenses(workspaceId, {
        startDate: startOfMonth,
        endDate: endOfMonth,
        categoryId: selectedCategoryFilter || undefined,
        kind: parseExpenseKindFilter(selectedKindFilter),
        limit: 50,
      });
      setTransactions(txRes.data);
      setPaginationCursor(txRes.meta?.pagination?.nextCursor || null);
      setHasMore(Boolean(txRes.meta?.pagination?.hasMore));

      // 3. Budgets for period
      const budgetRes = await apiClient.listExpenseBudgets(workspaceId, {
        period: periodString,
      });
      setBudgets(budgetRes.data);

      // 4. Monthly summaries
      const summaryRes = await apiClient.getExpenseMonthlySummary(workspaceId, {
        year: currentYear,
        month: currentMonth,
      });
      setMonthlySummaries(summaryRes.data);

      // 6. Eligible original expenses across workspace for refund picker
      try {
        const origRes = await apiClient.listExpenses(workspaceId, {
          kind: 'expense',
          limit: 100,
        });
        setEligibleOriginalExpenses(origRes.data);
      } catch (err: unknown) {
        setEligibleOriginalExpenses([]);
        setFeedback({
          severity: 'warning',
          message:
            err instanceof Error
              ? 'Refund source list unavailable; other expense data loaded.'
              : 'Refund source list unavailable; other expense data loaded.',
        });
      }
    } catch (err: unknown) {
      setFeedback({
        severity: 'danger',
        message: err instanceof Error ? err.message : 'Failed to load expense records.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [
    workspaceId,
    isAuthenticated,
    apiClient,
    currentYear,
    currentMonth,
    periodString,
    selectedCategoryFilter,
    selectedKindFilter,
  ]);

  useEffect(() => {
    loadExpenseData();
  }, [loadExpenseData]);

  // Opening Expenses is what turns it on for the rest of the account, such as custom sections.
  useEffect(() => {
    if (preferences?.expensesEnabled === false) void savePreferences({ expensesEnabled: true });
  }, [preferences?.expensesEnabled, savePreferences]);

  // Month navigation
  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  // Transaction submission
  const handleCreateOrUpdateExpense = async (data: {
    kind: 'expense' | 'income' | 'refund';
    amount: string;
    currency: string;
    transactionDate: string;
    categoryId?: string | null;
    paymentLabel?: string | null;
    note?: string | null;
    receiptFileId?: string | null;
    originalExpenseId?: string | null;
    timezone?: string;
  }) => {
    if (!workspaceId) return;

    const wasEditing = Boolean(editingExpense);
    if (editingExpense) {
      await apiClient.updateExpense(workspaceId, editingExpense.id, {
        baseRevision: editingExpense.revision,
        amount: data.amount,
        currency: data.currency,
        transactionDate: data.transactionDate,
        categoryId: data.categoryId,
        paymentLabel: data.paymentLabel,
        note: data.note,
        receiptFileId: data.receiptFileId,
        timezone: data.timezone,
      });
      setEditingExpense(null);
    } else {
      await apiClient.createExpense(workspaceId, {
        kind: data.kind,
        amount: data.amount,
        currency: data.currency,
        transactionDate: data.transactionDate,
        categoryId: data.categoryId,
        paymentLabel: data.paymentLabel,
        note: data.note,
        receiptFileId: data.receiptFileId,
        originalExpenseId: data.originalExpenseId,
        timezone: data.timezone,
      });
      // Clear draft on successful create
      if (typeof window !== 'undefined' && draftStorageKey) {
        try {
          localStorage.removeItem(draftStorageKey);
          setCreateDraft(null);
        } catch (err: unknown) {
          // Best-effort draft clear; private mode / quota errors must not block create success.
          setCreateDraft(null);
          void err;
        }
      }
    }

    toast(wasEditing ? 'Changes saved' : 'Saved to your expenses');
    await loadExpenseData();
  };

  const handleLoadMore = async () => {
    if (!workspaceId || !paginationCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const startOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
      const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
      const endOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

      const txRes = await apiClient.listExpenses(workspaceId, {
        startDate: startOfMonth,
        endDate: endOfMonth,
        categoryId: selectedCategoryFilter || undefined,
        kind: parseExpenseKindFilter(selectedKindFilter),
        limit: 50,
        cursor: paginationCursor,
      });
      setTransactions((prev) => [...prev, ...txRes.data]);
      setPaginationCursor(txRes.meta?.pagination?.nextCursor || null);
      setHasMore(Boolean(txRes.meta?.pagination?.hasMore));
    } catch (err: unknown) {
      setFeedback({
        severity: 'danger',
        message: err instanceof Error ? err.message : 'Failed to load more transactions.',
      });
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Transaction trash / delete
  const handleDeleteExpense = async (expenseId: string) => {
    if (!workspaceId || !confirm('Are you sure you want to delete this expense record?')) return;
    try {
      await apiClient.trashExpense(workspaceId, expenseId);
      toast('Removed from your expenses');
      await loadExpenseData();
    } catch (err: unknown) {
      setFeedback({
        severity: 'danger',
        message: err instanceof Error ? err.message : 'Failed to delete transaction.',
      });
    }
  };

  // Budget management
  const handleCreateBudget = async (data: {
    period: string;
    currency: string;
    categoryId?: string | null;
    amount: string;
  }) => {
    if (!workspaceId) return;
    await apiClient.createExpenseBudget(workspaceId, data);
    toast('Budget saved');
    await loadExpenseData();
  };

  const handleUpdateBudget = async (budgetId: string, amount: string) => {
    if (!workspaceId) return;
    await apiClient.updateExpenseBudget(workspaceId, budgetId, { amount });
    toast('Budget saved');
    await loadExpenseData();
  };

  const handleDeleteBudget = async (budgetId: string) => {
    if (!workspaceId || !confirm('Are you sure you want to delete this budget?')) return;
    try {
      await apiClient.deleteExpenseBudget(workspaceId, budgetId);
      toast('Budget removed');
      await loadExpenseData();
    } catch {
      toast('The budget couldn’t be removed. Try again.', { tone: 'error' });
    }
  };

  // CSV Export with explicit filtered vs all-records modes
  const handleExportCsv = async (
    mode: 'filtered' | 'all' = 'filtered',
    currencyFilter?: string
  ) => {
    if (!workspaceId) return;
    try {
      const startOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
      const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
      const endOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

      const query =
        mode === 'filtered'
          ? {
              startDate: startOfMonth,
              endDate: endOfMonth,
              categoryId: selectedCategoryFilter || undefined,
              kind: parseExpenseKindFilter(selectedKindFilter),
              currency: currencyFilter,
            }
          : {
              currency: currencyFilter,
            };

      const csvData = await apiClient.exportExpensesCsv(workspaceId, query);

      const filename =
        mode === 'filtered'
          ? `expenses-${periodString}-filtered.csv`
          : `expenses-all-records${currencyFilter ? `-${currencyFilter}` : ''}.csv`;

      // Browser download trigger
      const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setFeedback({
        severity: 'danger',
        message: err instanceof Error ? err.message : 'Failed to export CSV.',
      });
    }
  };

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (selectedCategoryFilter && tx.categoryId !== selectedCategoryFilter) return false;
      if (selectedKindFilter && tx.kind !== selectedKindFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchesNote = tx.note?.toLowerCase().includes(q);
        const matchesLabel = tx.paymentLabel?.toLowerCase().includes(q);
        const matchesCat = tx.categoryName?.toLowerCase().includes(q);
        if (!matchesNote && !matchesLabel && !matchesCat) return false;
      }
      return true;
    });
  }, [transactions, selectedCategoryFilter, selectedKindFilter, searchQuery]);

  return (
    <main
      style={{
        padding: `clamp(${spacing.base}px, 4vw, ${spacing.lg}px)`,
        boxSizing: 'border-box',
        width: '100%',
        maxWidth: '1100px',
        margin: '0 auto',
        fontFamily: typography.fontFamily.sans,
        display: 'flex',
        flexDirection: 'column',
        gap: spacing.lg,
      }}
    >
      {/* Top Header & Navigation */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: spacing.md,
        }}
      >
        <div>
          <h1
            style={{
              fontSize: typography.webScale.welcomeTitle,
              fontWeight: 'bold',
              margin: 0,
              color: palette.text.primary,
            }}
          >
            Expenses & Budgets
          </h1>
          <p
            style={{
              fontSize: typography.webScale.supporting,
              color: palette.text.secondary,
              margin: `${spacing.xs}px 0 0 0`,
            }}
          >
            Manage expenses, review monthly reports, and track budgets.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' }}>
          {/* Month selector */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: palette.surface,
              border: `1px solid ${palette.border.subtle}`,
              borderRadius: radii.sm,
              overflow: 'hidden',
            }}
          >
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              style={{
                border: 'none',
                background: 'transparent',
                color: palette.text.primary,
                minWidth: touchTargets.webMin,
                minHeight: touchTargets.webMin,
                padding: `${spacing.xs}px ${spacing.sm}px`,
                cursor: 'pointer',
                fontSize: '1rem',
              }}
            >
              <Icon name="chevron-left" />
            </button>
            <span
              style={{
                fontSize: typography.webScale.supporting,
                fontWeight: 'bold',
                padding: `0 ${spacing.sm}px`,
                color: palette.text.primary,
              }}
            >
              {MONTH_NAMES[currentMonth - 1]} {currentYear}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              style={{
                border: 'none',
                background: 'transparent',
                color: palette.text.primary,
                minWidth: touchTargets.webMin,
                minHeight: touchTargets.webMin,
                padding: `${spacing.xs}px ${spacing.sm}px`,
                cursor: 'pointer',
                fontSize: '1rem',
              }}
            >
              <Icon name="chevron-right" />
            </button>
          </div>

          <Button themeMode={themeMode} variant="primary" onClick={() => setIsCaptureOpen(true)}>
            <Icon name="plus" /> Record Transaction
          </Button>

          <Button themeMode={themeMode} variant="secondary" onClick={() => handleExportCsv()}>
            <Icon name="download" /> Export CSV
          </Button>
        </div>
      </div>

      {feedback && <Feedback severity={feedback.severity} message={feedback.message} />}

      {/* Navigation Tabs */}
      <div
        style={{
          display: 'flex',
          borderBottom: `2px solid ${palette.border.subtle}`,
          gap: spacing.xs,
        }}
      >
        {(
          [
            { id: 'transactions', label: `Transactions (${filteredTransactions.length})` },
            { id: 'report', label: 'Report' },
            { id: 'budgets', label: `Budgets (${budgets.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            aria-pressed={activeTab === tab.id}
            style={{
              padding: spacing.sm,
              whiteSpace: 'nowrap',
              border: 'none',
              borderBottom:
                activeTab === tab.id
                  ? `2px solid ${palette.action.primary}`
                  : '2px solid transparent',
              marginBottom: '-2px',
              backgroundColor: 'transparent',
              color: activeTab === tab.id ? palette.action.primary : palette.text.secondary,
              fontWeight: activeTab === tab.id ? 'bold' : 'normal',
              fontSize: typography.webScale.body,
              cursor: 'pointer',
              minHeight: touchTargets.webMin,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'transactions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.md }}>
          {/* Filters Bar */}
          <div
            style={{
              display: 'flex',
              gap: spacing.sm,
              flexWrap: 'wrap',
              alignItems: 'center',
              backgroundColor: palette.surface,
              padding: spacing.md,
              borderRadius: radii.card,
              border: `1px solid ${palette.border.subtle}`,
            }}
          >
            <input
              type="text"
              placeholder="Search notes, payment labels..."
              aria-label="Search transactions"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                flex: 2,
                minWidth: '200px',
                padding: `${spacing.xs}px ${spacing.sm}px`,
                border: `1px solid ${palette.border.strong}`,
                backgroundColor: palette.surface,
                color: palette.text.primary,
                borderRadius: radii.sm,
                fontSize: typography.webScale.supporting,
                height: '36px',
              }}
            />

            <select
              aria-label="Category"
              value={selectedCategoryFilter}
              onChange={(e) => setSelectedCategoryFilter(e.target.value)}
              style={{
                flex: 1,
                minWidth: '150px',
                padding: `${spacing.xs}px ${spacing.sm}px`,
                border: `1px solid ${palette.border.strong}`,
                backgroundColor: palette.surface,
                color: palette.text.primary,
                borderRadius: radii.sm,
                fontSize: typography.webScale.supporting,
                height: '36px',
              }}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Type"
              value={selectedKindFilter}
              onChange={(e) => setSelectedKindFilter(e.target.value)}
              style={{
                flex: 1,
                minWidth: '120px',
                padding: `${spacing.xs}px ${spacing.sm}px`,
                border: `1px solid ${palette.border.strong}`,
                backgroundColor: palette.surface,
                color: palette.text.primary,
                borderRadius: radii.sm,
                fontSize: typography.webScale.supporting,
                height: '36px',
              }}
            >
              <option value="">All Types</option>
              <option value="expense">Expenses Only</option>
              <option value="income">Income Only</option>
              <option value="refund">Refunds Only</option>
            </select>
          </div>

          {/* Transactions List */}
          {filteredTransactions.length === 0 ? (
            <Card themeMode={themeMode}>
              <EmptyState
                themeMode={themeMode}
                title="No transactions found"
                description={`No transactions recorded in ${MONTH_NAMES[currentMonth - 1]} ${currentYear} matching your filters.`}
                actionLabel="Record Transaction"
                onAction={() => setIsCaptureOpen(true)}
              />
            </Card>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
              {filteredTransactions.map((tx) => {
                const isExpense = tx.kind === 'expense';
                const isIncome = tx.kind === 'income';

                const sign = isExpense ? '-' : '+';
                const color = isExpense
                  ? palette.status.danger
                  : isIncome
                    ? palette.status.success
                    : palette.status.info;

                return (
                  <div
                    key={tx.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      backgroundColor: palette.surface,
                      padding: `${spacing.md}px ${spacing.lg}px`,
                      borderRadius: radii.card,
                      border: `1px solid ${palette.border.subtle}`,
                      flexWrap: 'wrap',
                      gap: spacing.sm,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: spacing.md }}>
                      <span style={{ fontSize: '1.5rem', color: palette.text.secondary }}>
                        <Icon name={isExpense || isIncome ? 'wallet' : 'undo'} />
                      </span>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: spacing.xs }}>
                          <span
                            style={{
                              fontWeight: 'bold',
                              color: palette.text.primary,
                              fontSize: typography.webScale.body,
                            }}
                          >
                            {tx.note ||
                              tx.paymentLabel ||
                              (isExpense ? 'Expense' : isIncome ? 'Income' : 'Refund')}
                          </span>
                          {tx.categoryName && (
                            <span
                              style={{
                                fontSize: typography.webScale.metadata,
                                padding: `2px ${spacing.xs}px`,
                                borderRadius: radii.sm,
                                backgroundColor: palette.surfaceRaised,
                                color: palette.text.secondary,
                              }}
                            >
                              {tx.categoryName}
                            </span>
                          )}
                          {tx.receiptFileId && (
                            <span
                              title="Receipt attached"
                              style={{ fontSize: typography.webScale.metadata }}
                            >
                              <Icon name="attachment" />
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: typography.webScale.metadata,
                            color: palette.text.secondary,
                          }}
                        >
                          {tx.transactionDate} {tx.paymentLabel ? `• ${tx.paymentLabel}` : ''}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: spacing.lg }}>
                      <div style={{ textAlign: 'right' }}>
                        <span
                          style={{
                            fontSize: typography.webScale.sectionHeading,
                            fontWeight: 'bold',
                            color,
                          }}
                        >
                          {sign}
                          {tx.amountFormatted} {tx.currency}
                        </span>
                      </div>

                      <div style={{ display: 'flex', gap: spacing.xs }}>
                        <button
                          type="button"
                          onClick={async () => {
                            setEditingExpense(tx);
                            if (tx.receiptFileId && workspaceId) {
                              try {
                                const fileRes = await apiClient.getFileMetadata(
                                  workspaceId,
                                  tx.receiptFileId
                                );
                                if (fileRes?.data) {
                                  setAvailableReceipts([
                                    { id: fileRes.data.id, fileName: fileRes.data.fileName },
                                  ]);
                                }
                              } catch {
                                setAvailableReceipts([]);
                              }
                            } else {
                              setAvailableReceipts([]);
                            }
                            setIsCaptureOpen(true);
                          }}
                          aria-label={`Edit ${tx.note || tx.paymentLabel || tx.kind}, ${tx.amountFormatted} ${tx.currency}`}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            color: palette.action.primary,
                            fontSize: typography.webScale.supporting,
                            padding: spacing.xs,
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(tx.id)}
                          aria-label={`Delete ${tx.note || tx.paymentLabel || tx.kind}, ${tx.amountFormatted} ${tx.currency}`}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            color: palette.status.danger,
                            fontSize: typography.webScale.supporting,
                            padding: spacing.xs,
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {hasMore && (
            <div style={{ textAlign: 'center', marginTop: spacing.md }}>
              <Button
                themeMode={themeMode}
                variant="secondary"
                onClick={handleLoadMore}
                disabled={isLoadingMore}
              >
                {isLoadingMore ? 'Loading More...' : 'Load More Transactions'}
              </Button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'report' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.md }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: spacing.sm,
              flexWrap: 'wrap',
            }}
          >
            <Button
              themeMode={themeMode}
              variant="secondary"
              onClick={() => handleExportCsv('all')}
            >
              <Icon name="download" /> Export All Records
            </Button>
          </div>
          <ExpenseReportView
            themeMode={themeMode}
            summaries={monthlySummaries}
            year={currentYear}
            month={currentMonth}
            onExportCsv={(currency) => handleExportCsv('filtered', currency)}
            isLoading={isLoading}
          />
        </div>
      )}

      {activeTab === 'budgets' && (
        <ExpenseBudgetView
          themeMode={themeMode}
          defaultCurrency={usualCurrency}
          budgets={budgets}
          period={periodString}
          categories={categories}
          onCreateBudget={handleCreateBudget}
          onUpdateBudget={handleUpdateBudget}
          onDeleteBudget={handleDeleteBudget}
          isLoading={isLoading}
        />
      )}

      {/* Capture Dialog */}
      <ExpenseCaptureDialog
        themeMode={themeMode}
        defaultCurrency={usualCurrency}
        isOpen={isCaptureOpen}
        onClose={() => {
          setIsCaptureOpen(false);
          setEditingExpense(null);
        }}
        onSubmit={handleCreateOrUpdateExpense}
        categories={categories}
        availableReceipts={availableReceipts}
        receiptsEnabled={capabilities.files}
        receiptsUnavailableMessage={
          !capabilities.files
            ? 'Receipts aren’t connected on this server yet. Everything else can still be saved.'
            : 'No verified receipt files are available to attach yet. You can still save the transaction.'
        }
        availableOriginalExpenses={eligibleOriginalExpenses}
        initialValues={captureValues}
        mode={editingExpense ? 'edit' : 'create'}
      />
    </main>
  );
}
