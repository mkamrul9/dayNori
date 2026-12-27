'use client';

import React from 'react';
import Link from 'next/link';
import { Icon } from '@daynori/ui-web';
import { useAuth } from '../../components/AuthContext';
import { useShell } from '../../components/ShellContext';
import { SettingsPageChrome } from '../../components/settings/SettingsPageChrome';
import { SETTINGS_GROUPS } from '../../components/settings/settingsGroups';
import { NoriFigure } from '../../nori/NoriFigure';

const THEMES = [
  { id: 'light', label: 'Light', icon: 'sun' },
  { id: 'dark', label: 'Dark', icon: 'moon' },
  { id: 'system', label: 'Auto', icon: 'sliders' },
] as const;

export default function SettingsPage() {
  const { themePreference, setTheme, openModal } = useShell();
  const { user, isAuthenticated, preferences, savePreferences, openAuthModal } = useAuth();
  const companion = preferences?.noriCompanion;
  const name = user?.displayName || user?.email?.split('@')[0] || 'You';

  return (
    <SettingsPageChrome title="Settings">
      {isAuthenticated ? (
        <Link href="/settings/account" className="dn-me">
          <NoriFigure mood="idle" size={52} />
          <span className="dn-me-text">
            <strong>{name}</strong>
            <small>{user?.email}</small>
          </span>
          <Icon name="chevron-right" size={20} />
        </Link>
      ) : (
        <button type="button" className="dn-me" onClick={() => openAuthModal()}>
          <NoriFigure mood="wave" size={52} />
          <span className="dn-me-text">
            <strong>Sign in or create an account</strong>
            <small>Your day, on every device</small>
          </span>
          <Icon name="chevron-right" size={20} />
        </button>
      )}

      <div className="dn-theme-choice" role="group" aria-label="Theme">
        {THEMES.map((theme) => (
          <button
            key={theme.id}
            type="button"
            aria-pressed={themePreference === theme.id}
            onClick={() => setTheme(theme.id)}
          >
            <Icon name={theme.icon} size={18} />
            {theme.label}
          </button>
        ))}
      </div>

      <ul className="dn-surface dn-list">
        {isAuthenticated && (
          <li>
            <label className="dn-row">
              <span className="dn-tone-chip dn-tone-sun">
                <Icon name="sparkle" size={20} />
              </span>
              <span className="dn-setting-text">
                <strong>Nori walks around</strong>
                <small>Drag Nori anywhere, or tap to talk</small>
              </span>
              <input
                type="checkbox"
                role="switch"
                className="dn-switch"
                checked={companion?.enabled !== false}
                onChange={(event) =>
                  void savePreferences({
                    noriCompanion: {
                      position: 'bottom-right',
                      reducedMotion: false,
                      ...companion,
                      enabled: event.target.checked,
                    },
                  })
                }
              />
            </label>
          </li>
        )}
        <li>
          <button
            type="button"
            className="dn-row dn-row-button"
            onClick={() => openModal('onboarding-replay')}
          >
            <span className="dn-tone-chip dn-tone-coral">
              <Icon name="help" size={20} />
            </span>
            <span className="dn-setting-text">
              <strong>Show me how it works</strong>
              <small>A one-minute guide with Nori</small>
            </span>
            <Icon name="chevron-right" size={18} />
          </button>
        </li>
        <li>
          <Link href="/get" className="dn-row">
            <span className="dn-tone-chip dn-tone-teal">
              <Icon name="download" size={20} />
            </span>
            <span className="dn-setting-text">
              <strong>Put Daynori on your phone</strong>
              <small>Android, iPhone and iPad</small>
            </span>
            <Icon name="chevron-right" size={18} />
          </Link>
        </li>
      </ul>

      <nav aria-label="Settings groups">
        <ul className="dn-surface dn-list">
          {SETTINGS_GROUPS.map((group) => (
            <li key={group.id}>
              <Link href={group.href} id={`settings-group-${group.id}`} className="dn-row">
                <span className={`dn-tone-chip dn-tone-${group.tone}`}>
                  <Icon name={group.icon} size={20} />
                </span>
                <span className="dn-setting-text">
                  <strong>{group.title}</strong>
                  <small>{group.description}</small>
                </span>
                <Icon name="chevron-right" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </SettingsPageChrome>
  );
}
