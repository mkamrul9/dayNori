'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { OfflineAccess } from '../OfflineAccess';
import { UNSET_TIME_ZONE } from '@daynori/domain';
import { colors, radii, spacing, touchTargets, typography } from '@daynori/design-tokens';
import { Button, Card, Feedback, AccountDeletionDialog, Icon } from '@daynori/ui-web';
import { ReminderAgendaView } from '../ReminderAgendaView';
import { createWebApiClient } from '../../data/webApiClient';
import { useShell } from '../ShellContext';
import { useAuth } from '../AuthContext';
import { useFeatureNavigation } from '../../navigation/useFeatureNavigation';
import { useSettingsPreferences } from './useSettingsPreferences';

type Prefs = ReturnType<typeof useSettingsPreferences>;

/** Every zone the browser knows, always including the saved one so the list never hides it. */
function timeZoneChoices(saved: string): string[] {
  const zones = new Set(Intl.supportedValuesOf('timeZone'));
  if (saved !== UNSET_TIME_ZONE && saved !== 'Etc/UTC') zones.add(saved);
  return [...zones].filter((zone) => zone !== UNSET_TIME_ZONE && zone !== 'Etc/UTC').sort();
}

function PrefFeedback({ prefs }: { prefs: Prefs }) {
  const { themeMode } = useShell();
  if (prefs.isLoading) {
    return <Feedback severity="info" message="Loading your settings…" themeMode={themeMode} />;
  }
  if (prefs.loadError) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: `${spacing.sm}px` }}>
        <Feedback severity="danger" message={prefs.loadError} themeMode={themeMode} />
        <Button
          variant="secondary"
          size="compact"
          themeMode={themeMode}
          onClick={() => void prefs.handleReload()}
          id="settings-retry-load-btn"
        >
          Retry
        </Button>
      </div>
    );
  }
  if (!prefs.feedback) return null;
  return (
    <Feedback
      severity={prefs.feedback.severity}
      message={prefs.feedback.message}
      themeMode={themeMode}
    />
  );
}

export function AppearanceSettingsSection() {
  const {
    themeMode,
    setTheme,
    textScale,
    setTextScale,
    direction,
    setDirection,
    language,
    setLanguage,
    shortcutsEnabled,
    setShortcutsEnabled,
  } = useShell();
  const palette = colors[themeMode];

  return (
    <>
      <Card themeMode={themeMode}>
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Color Theme
        </h2>
        <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: palette.text.secondary }}>
          Select warm paper light mode or deep ink dark mode. Both meet WCAG 2.2 contrast standards.
        </p>
        <div
          role="radiogroup"
          aria-label="Color theme selection"
          style={{ display: 'flex', gap: `${spacing.sm}px`, flexWrap: 'wrap' }}
        >
          <Button
            variant={themeMode === 'light' ? 'primary' : 'secondary'}
            size="compact"
            themeMode={themeMode}
            onClick={() => setTheme('light')}
            id="set-theme-light"
          >
            <Icon name="sun" /> Warm Paper (Light)
          </Button>
          <Button
            variant={themeMode === 'dark' ? 'primary' : 'secondary'}
            size="compact"
            themeMode={themeMode}
            onClick={() => setTheme('dark')}
            id="set-theme-dark"
          >
            <Icon name="moon" /> Deep Ink (Dark)
          </Button>
        </div>
      </Card>

      <Card themeMode={themeMode}>
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Text size
        </h2>
        <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: palette.text.secondary }}>
          Make everything easier to read. Browser zoom still works too.
        </p>
        <div
          role="group"
          aria-label="Text scale options"
          style={{ display: 'flex', gap: `${spacing.xs}px`, flexWrap: 'wrap' }}
        >
          {[100, 125, 150, 175, 200].map((scale) => (
            <button
              key={scale}
              type="button"
              id={`scale-${scale}`}
              aria-pressed={textScale === scale}
              onClick={() => setTextScale(scale)}
              style={{
                padding: '6px 14px',
                borderRadius: `${radii.sm}px`,
                border: `1.5px solid ${
                  textScale === scale ? palette.action.primary : palette.border.subtle
                }`,
                backgroundColor: textScale === scale ? palette.surfaceRaised : palette.surface,
                color: textScale === scale ? palette.action.primary : palette.text.primary,
                fontWeight: textScale === scale ? 700 : 500,
                fontSize: '13px',
                cursor: 'pointer',
                minHeight: `${touchTargets.webMin}px`,
                minWidth: `${touchTargets.webMin}px`,
              }}
            >
              {scale}%
            </button>
          ))}
        </div>
      </Card>

      <Card themeMode={themeMode}>
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Reading Direction
        </h2>
        <div style={{ display: 'flex', gap: `${spacing.sm}px`, flexWrap: 'wrap' }}>
          <Button
            variant={direction === 'ltr' ? 'primary' : 'secondary'}
            size="compact"
            themeMode={themeMode}
            onClick={() => setDirection('ltr')}
            id="direction-ltr-btn"
          >
            Left-to-Right (LTR)
          </Button>
          <Button
            variant={direction === 'rtl' ? 'primary' : 'secondary'}
            size="compact"
            themeMode={themeMode}
            onClick={() => setDirection('rtl')}
            id="direction-rtl-btn"
          >
            Right-to-Left (RTL)
          </Button>
        </div>
      </Card>

      <Card themeMode={themeMode}>
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Language &amp; Bangla (বাংলা) Readability
        </h2>
        <div
          style={{
            display: 'flex',
            gap: `${spacing.sm}px`,
            marginBottom: `${spacing.base}px`,
            flexWrap: 'wrap',
          }}
        >
          <Button
            variant={language === 'en' ? 'primary' : 'secondary'}
            size="compact"
            themeMode={themeMode}
            onClick={() => setLanguage('en')}
            id="lang-en-btn"
          >
            English
          </Button>
          <Button
            variant={language === 'bn' ? 'primary' : 'secondary'}
            size="compact"
            themeMode={themeMode}
            onClick={() => setLanguage('bn')}
            id="lang-bn-btn"
          >
            বাংলা (Bangla)
          </Button>
        </div>
        <div
          style={{
            padding: `${spacing.base}px`,
            borderRadius: `${radii.sm}px`,
            backgroundColor: palette.surfaceRaised,
            border: `1px solid ${palette.border.subtle}`,
            lineHeight: typography.lineHeight.bangla,
          }}
        >
          <div style={{ fontSize: '18px', fontWeight: 700, color: palette.text.primary }}>
            আজকের দিনটি গুছিয়ে নিন — দিনপঞ্জি, রুটিন এবং দৈনন্দিন কাজ
          </div>
        </div>
      </Card>

      <Card themeMode={themeMode}>
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Keyboard shortcuts
        </h2>
        <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: palette.text.secondary }}>
          Press one key to search, add or move around. Turn this off if you use voice typing or a
          switch.
        </p>
        <div style={{ display: 'flex', gap: `${spacing.sm}px`, flexWrap: 'wrap' }}>
          <Button
            variant={shortcutsEnabled ? 'primary' : 'secondary'}
            size="compact"
            themeMode={themeMode}
            onClick={() => setShortcutsEnabled(true)}
            id="shortcuts-enable-btn"
          >
            On
          </Button>
          <Button
            variant={!shortcutsEnabled ? 'primary' : 'secondary'}
            size="compact"
            themeMode={themeMode}
            onClick={() => setShortcutsEnabled(false)}
            id="shortcuts-disable-btn"
          >
            Off
          </Button>
        </div>
      </Card>
    </>
  );
}

export function AccountSettingsSection() {
  const { themeMode } = useShell();
  const { csrfToken } = useAuth();
  const prefs = useSettingsPreferences();
  const palette = colors[themeMode];
  const [isDeletionDialogOpen, setIsDeletionDialogOpen] = useState(false);

  return (
    <>
      <PrefFeedback prefs={prefs} />
      <Card themeMode={themeMode}>
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Your account
        </h2>
        {!prefs.isAuthenticated ? (
          <div>
            <p style={{ margin: '0 0 12px 0', fontSize: '14px', color: palette.text.secondary }}>
              Sign in to open your space on any device.
            </p>
            <Button
              variant="primary"
              size="compact"
              themeMode={themeMode}
              onClick={() => prefs.openAuthModal()}
              id="settings-sign-in-btn"
            >
              Sign in
            </Button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: `${spacing.base}px` }}>
            <div
              style={{
                padding: `${spacing.sm}px ${spacing.base}px`,
                borderRadius: `${radii.sm}px`,
                backgroundColor: palette.surfaceRaised,
                border: `1px solid ${palette.border.subtle}`,
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: palette.text.secondary }}>
                Signed in as
              </div>
              <div className="daynori-break" style={{ fontSize: '14px', fontWeight: 600 }}>
                {prefs.user?.email ?? prefs.user?.id}
              </div>
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: palette.text.secondary,
                  marginTop: 8,
                }}
              >
                Your space
              </div>
              <div
                id="active-workspace-id"
                style={{
                  fontSize: '14px',
                  fontWeight: 600,
                  color: prefs.workspaceId ? palette.status.success : palette.text.secondary,
                  fontFamily: 'monospace',
                }}
              >
                {prefs.workspaceId ? prefs.workspaceId : 'Workspace not provisioned'}
              </div>
              {!prefs.workspaceId ? (
                <Button
                  variant="secondary"
                  size="compact"
                  themeMode={themeMode}
                  onClick={() => void prefs.handleProvisionWorkspace()}
                  disabled={prefs.isProvisioning}
                  id="provision-workspace-btn"
                  style={{ marginTop: 8 }}
                >
                  {prefs.isProvisioning ? 'Provisioning...' : 'Provision Workspace'}
                </Button>
              ) : null}
            </div>
            <Button
              variant="secondary"
              size="compact"
              themeMode={themeMode}
              onClick={() => void prefs.signOut()}
              id="settings-sign-out-btn"
            >
              Sign out
            </Button>
          </div>
        )}
      </Card>

      {prefs.isAuthenticated ? (
        <Card themeMode={themeMode} id="account-deletion">
          <h2
            style={{
              margin: '0 0 4px 0',
              fontSize: `${typography.webScale.sectionHeading}px`,
              color: palette.status.danger,
            }}
          >
            Delete account
          </h2>
          <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: palette.text.secondary }}>
            This removes your account and everything in it for good. We ask for your password first.
          </p>
          <Button
            variant="danger"
            size="compact"
            themeMode={themeMode}
            onClick={() => setIsDeletionDialogOpen(true)}
            id="open-account-deletion-btn"
          >
            <Icon name="trash" /> Delete Account
          </Button>
        </Card>
      ) : null}

      <AccountDeletionDialog
        isOpen={isDeletionDialogOpen}
        onClose={() => setIsDeletionDialogOpen(false)}
        themeMode={themeMode}
        userEmail={prefs.user?.email}
        onRequestDeletion={async (password) => {
          const client = createWebApiClient({ csrfToken });
          return await client.requestAccountDeletion({ password });
        }}
        onConfirmDeletion={async (confirmationToken) => {
          const client = createWebApiClient({ csrfToken });
          return await client.confirmAccountDeletion({ confirmationToken });
        }}
        onSuccess={async () => {
          await prefs.signOut();
          window.location.href = '/';
        }}
      />
    </>
  );
}

export function NotificationsSettingsSection() {
  const { themeMode } = useShell();
  const { csrfToken } = useAuth();
  const prefs = useSettingsPreferences();
  const palette = colors[themeMode];

  return (
    <>
      <PrefFeedback prefs={prefs} />
      <ReminderAgendaView
        workspaceId={prefs.workspaceId}
        isAuthenticated={prefs.isAuthenticated}
        userId={prefs.user?.id}
        apiClient={createWebApiClient({ csrfToken })}
        themeMode={themeMode}
      />

      <Card themeMode={themeMode}>
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Quiet hours
        </h2>
        <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: palette.text.secondary }}>
          Reminders wait until your quiet time is over.
        </p>
        {!prefs.isAuthenticated ? (
          <Button
            variant="primary"
            size="compact"
            themeMode={themeMode}
            onClick={() => prefs.openAuthModal()}
            id="quiet-hours-sign-in-btn"
          >
            Sign in to manage quiet hours
          </Button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: `${spacing.base}px` }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: `${spacing.sm}px` }}>
              <input
                type="checkbox"
                id="quiet-hours-enabled"
                checked={prefs.formQuietHours.enabled}
                onChange={(e) =>
                  prefs.setFormQuietHours({ ...prefs.formQuietHours, enabled: e.target.checked })
                }
                style={{ width: 18, height: 18 }}
              />
              <span style={{ fontSize: 14, fontWeight: 500 }}>Turn on quiet hours</span>
            </label>
            <div
              className="daynori-responsive-grid"
              style={{ opacity: prefs.formQuietHours.enabled ? 1 : 0.55 }}
            >
              <div>
                <label
                  htmlFor="quiet-hours-start"
                  style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}
                >
                  From
                </label>
                <input
                  id="quiet-hours-start"
                  type="time"
                  disabled={!prefs.formQuietHours.enabled}
                  value={prefs.formQuietHours.start}
                  onChange={(e) =>
                    prefs.setFormQuietHours({ ...prefs.formQuietHours, start: e.target.value })
                  }
                  style={{
                    width: '100%',
                    minHeight: touchTargets.webMin,
                    padding: '8px 12px',
                    borderRadius: radii.sm,
                    border: `1px solid ${palette.border.subtle}`,
                    backgroundColor: palette.surface,
                    color: palette.text.primary,
                  }}
                />
              </div>
              <div>
                <label
                  htmlFor="quiet-hours-end"
                  style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}
                >
                  Until
                </label>
                <input
                  id="quiet-hours-end"
                  type="time"
                  disabled={!prefs.formQuietHours.enabled}
                  value={prefs.formQuietHours.end}
                  onChange={(e) =>
                    prefs.setFormQuietHours({ ...prefs.formQuietHours, end: e.target.value })
                  }
                  style={{
                    width: '100%',
                    minHeight: touchTargets.webMin,
                    padding: '8px 12px',
                    borderRadius: radii.sm,
                    border: `1px solid ${palette.border.subtle}`,
                    backgroundColor: palette.surface,
                    color: palette.text.primary,
                  }}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: spacing.sm, flexWrap: 'wrap' }}>
              <Button
                variant="primary"
                size="compact"
                themeMode={themeMode}
                disabled={prefs.isSaving}
                id="save-quiet-hours-btn"
                onClick={() =>
                  void prefs.handleSavePreferences({ quietHours: prefs.formQuietHours })
                }
              >
                {prefs.isSaving ? 'Saving…' : 'Save quiet hours'}
              </Button>
              <Button
                variant="secondary"
                size="compact"
                themeMode={themeMode}
                disabled={prefs.isSaving}
                onClick={() => void prefs.handleReload()}
              >
                Reload
              </Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}

export function WorkspaceSettingsSection() {
  const { themeMode } = useShell();
  const prefs = useSettingsPreferences();
  const { isOperator } = useFeatureNavigation();
  const palette = colors[themeMode];

  return (
    <>
      <PrefFeedback prefs={prefs} />
      <Card themeMode={themeMode}>
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Dates and lists
        </h2>
        {!prefs.isAuthenticated ? (
          <Button
            variant="primary"
            size="compact"
            themeMode={themeMode}
            onClick={() => prefs.openAuthModal()}
            id="workspace-sign-in-btn"
          >
            Sign in
          </Button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: `${spacing.base}px` }}>
            <div className="daynori-responsive-grid">
              <div>
                <label
                  htmlFor="time-zone-select"
                  style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}
                >
                  Time zone
                </label>
                <select
                  id="time-zone-select"
                  value={prefs.formTimeZone}
                  onChange={(e) => prefs.setFormTimeZone(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: radii.sm,
                    border: `1px solid ${palette.border.subtle}`,
                    backgroundColor: palette.surface,
                    color: palette.text.primary,
                    minHeight: touchTargets.webMin,
                  }}
                >
                  <option value={UNSET_TIME_ZONE}>Same as my device</option>
                  <option value="Etc/UTC">UTC</option>
                  {timeZoneChoices(prefs.formTimeZone).map((zone) => (
                    <option key={zone} value={zone}>
                      {zone.replaceAll('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="locale-select"
                  style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}
                >
                  Language and region
                </label>
                <select
                  id="locale-select"
                  value={prefs.formLocale}
                  onChange={(e) => prefs.setFormLocale(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: radii.sm,
                    border: `1px solid ${palette.border.subtle}`,
                    backgroundColor: palette.surface,
                    color: palette.text.primary,
                    minHeight: touchTargets.webMin,
                  }}
                >
                  <option value="en">English</option>
                  <option value="en-US">English (United States)</option>
                  <option value="en-GB">English (United Kingdom)</option>
                  <option value="bn">বাংলা (Bangla)</option>
                  <option value="es">Español</option>
                  <option value="fr">Français</option>
                  <option value="de">Deutsch</option>
                  <option value="ja">日本語</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                Week starts on
              </label>
              <div
                role="radiogroup"
                aria-label="Week start day"
                style={{ display: 'flex', gap: spacing.xs, flexWrap: 'wrap' }}
              >
                {(['monday', 'sunday', 'saturday'] as const).map((day) => {
                  const isSelected = prefs.formWeekStart === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      id={`weekstart-${day}-btn`}
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => prefs.setFormWeekStart(day)}
                      style={{
                        padding: '6px 16px',
                        borderRadius: radii.sm,
                        border: `1.5px solid ${isSelected ? palette.action.primary : palette.border.subtle}`,
                        backgroundColor: isSelected ? palette.surfaceRaised : palette.surface,
                        color: isSelected ? palette.action.primary : palette.text.primary,
                        fontWeight: isSelected ? 700 : 500,
                        fontSize: 13,
                        cursor: 'pointer',
                        minHeight: touchTargets.webMin,
                        textTransform: 'capitalize',
                      }}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: spacing.sm }}>
              <input
                type="checkbox"
                id="compact-mode-toggle"
                checked={prefs.formCompactMode}
                onChange={(e) => prefs.setFormCompactMode(e.target.checked)}
                style={{ width: 18, height: 18 }}
              />
              <span style={{ fontSize: 14, fontWeight: 500 }}>Tighter lists</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: spacing.sm }}>
              <input
                type="checkbox"
                id="expenses-enabled-toggle"
                checked={prefs.formExpensesEnabled}
                onChange={(e) => prefs.setFormExpensesEnabled(e.target.checked)}
                style={{ width: 18, height: 18 }}
              />
              <span style={{ fontSize: 14, fontWeight: 500 }}>Show Expenses</span>
            </label>

            <div style={{ display: 'flex', gap: spacing.sm, flexWrap: 'wrap' }}>
              <Button
                variant="primary"
                size="compact"
                themeMode={themeMode}
                onClick={() => void prefs.handleSavePreferences()}
                disabled={prefs.isSaving}
                id="save-preferences-btn"
              >
                {prefs.isSaving ? 'Saving…' : 'Save'}
              </Button>
              <Button
                variant="secondary"
                size="compact"
                themeMode={themeMode}
                onClick={() => void prefs.handleReload()}
                disabled={prefs.isSaving}
                id="reload-preferences-btn"
              >
                Undo my edits
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card themeMode={themeMode} id="visible-features">
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Choose your features
        </h2>
        <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: palette.text.secondary }}>
          Pin what you use most and hide the rest. Hiding never deletes anything.
        </p>
        <Link href="/features" style={{ textDecoration: 'none' }}>
          <Button variant="primary" size="compact" themeMode={themeMode} id="open-all-features-btn">
            <Icon name="sliders" /> Open All features
          </Button>
        </Link>
      </Card>

      {prefs.isAuthenticated && isOperator ? (
        <Card themeMode={themeMode} id="optional-modules-status">
          <h2
            style={{
              margin: `0 0 ${spacing.sm}px`,
              fontSize: typography.webScale.sectionHeading,
              color: palette.text.primary,
            }}
          >
            Optional modules
          </h2>
          <p
            className="daynori-break"
            style={{ margin: 0, color: palette.text.secondary, fontSize: 14 }}
          >
            <Link href="/developer" style={{ color: palette.action.primary }}>
              Developer tools
            </Link>{' '}
            for features that are not released.
          </p>
        </Card>
      ) : null}
    </>
  );
}

export function PrivacySettingsSection() {
  const { themeMode, openModal } = useShell();
  const prefs = useSettingsPreferences();
  const palette = colors[themeMode];

  return (
    <>
      <PrefFeedback prefs={prefs} />
      <Card themeMode={themeMode}>
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Journal previews
        </h2>
        <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: palette.text.secondary }}>
          Hide what you wrote in lists and search, so nobody reads it over your shoulder.
        </p>
        {!prefs.isAuthenticated ? (
          <Button
            variant="primary"
            size="compact"
            themeMode={themeMode}
            onClick={() => prefs.openAuthModal()}
          >
            Sign in to manage privacy
          </Button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.base }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: spacing.sm }}>
              <input
                type="checkbox"
                id="suppress-snippets-toggle"
                checked={prefs.formSuppressSnippets}
                onChange={(e) => prefs.setFormSuppressSnippets(e.target.checked)}
                style={{ width: 18, height: 18 }}
              />
              <span style={{ fontSize: 14, fontWeight: 500 }}>Hide reflection text snippets</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: spacing.sm }}>
              <input
                type="checkbox"
                id="journal-preview-hidden-toggle"
                checked={prefs.formJournalPreviewHidden}
                onChange={(e) => prefs.setFormJournalPreviewHidden(e.target.checked)}
                style={{ width: 18, height: 18 }}
              />
              <span style={{ fontSize: 14, fontWeight: 500 }}>Hide journal previews in search</span>
            </label>
            <Button
              variant="primary"
              size="compact"
              themeMode={themeMode}
              disabled={prefs.isSaving}
              id="save-privacy-btn"
              onClick={() =>
                void prefs.handleSavePreferences({
                  suppressBodySnippets: prefs.formSuppressSnippets,
                  journalPreviewHidden: prefs.formJournalPreviewHidden,
                })
              }
            >
              {prefs.isSaving ? 'Saving…' : 'Save privacy preferences'}
            </Button>
          </div>
        )}
      </Card>

      <Card themeMode={themeMode} id="sync-recovery">
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Sync and offline
        </h2>
        <div style={{ display: 'flex', gap: spacing.sm, flexWrap: 'wrap' }}>
          <Button
            variant="secondary"
            size="compact"
            themeMode={themeMode}
            onClick={() => openModal('sync-diagnostics')}
            id="open-sync-diagnostics-btn"
          >
            <Icon name="refresh" /> Check sync
          </Button>
          <Button
            variant="secondary"
            size="compact"
            themeMode={themeMode}
            onClick={() => openModal('recovery-export')}
            id="open-recovery-export-btn"
          >
            <Icon name="save" /> Save unsynced changes
          </Button>
        </div>
        <OfflineAccess />
      </Card>

      <Card themeMode={themeMode} id="workspace-portability">
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Your data
        </h2>
        <Button
          variant="primary"
          size="compact"
          themeMode={themeMode}
          onClick={() => openModal('workspace-portability')}
          id="open-workspace-portability-btn"
        >
          <Icon name="archive" /> Export or import
        </Button>
      </Card>

      <Card themeMode={themeMode}>
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Where your things are kept
        </h2>
        <Feedback
          severity="info"
          message="Your tasks, notes and journal are kept on this device and synced to your account."
          themeMode={themeMode}
        />
      </Card>
    </>
  );
}

export function HelpSettingsSection() {
  const { themeMode, openModal } = useShell();
  const palette = colors[themeMode];

  return (
    <>
      <Card themeMode={themeMode} id="onboarding">
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Quick guide
        </h2>
        <p
          className="daynori-break"
          style={{ margin: '0 0 16px 0', fontSize: '13px', color: palette.text.secondary }}
        >
          A one-minute look around with Nori. Nothing you saved changes.
        </p>
        <Button
          variant="secondary"
          size="compact"
          themeMode={themeMode}
          onClick={() => openModal('onboarding-replay')}
          id="replay-onboarding-btn"
        >
          <Icon name="sparkle" /> Replay beginner guide
        </Button>
      </Card>

      <Card themeMode={themeMode}>
        <h2
          style={{
            margin: '0 0 4px 0',
            fontSize: `${typography.webScale.sectionHeading}px`,
            color: palette.text.primary,
          }}
        >
          Help and support
        </h2>
        <div style={{ display: 'flex', gap: spacing.sm, flexWrap: 'wrap' }}>
          <Link href="/help" style={{ textDecoration: 'none' }}>
            <Button variant="primary" size="compact" themeMode={themeMode} id="settings-open-help">
              <Icon name="help" /> Open Help
            </Button>
          </Link>
          <Link href="/support" style={{ textDecoration: 'none' }}>
            <Button
              variant="secondary"
              size="compact"
              themeMode={themeMode}
              id="settings-open-support"
            >
              Feedback and contact
            </Button>
          </Link>
          <Button
            variant="secondary"
            size="compact"
            themeMode={themeMode}
            onClick={() => openModal('help')}
            id="settings-shortcuts-btn"
          >
            Keyboard shortcuts
          </Button>
        </div>
      </Card>
    </>
  );
}
