'use client';

import { Icon } from '@daynori/ui-web';
import React from 'react';
import { useShell } from './ShellContext';
import { useNori } from '../nori/NoriContext';
import { TourTarget } from '../tours/TourTarget';

/**
 * The header holds only what every screen needs: identity, search, create, and account.
 * Destinations belong to the navigation, and settings to the menu, so neither repeats here.
 */
export const AppHeader: React.FC = () => {
  const { themeMode, toggleTheme, openModal, isMobileDrawerOpen, setMobileDrawerOpen } = useShell();
  const nori = useNori();
  const inverse = themeMode === 'dark' ? '-inverse' : '';

  return (
    <header role="banner" className="daynori-app-header">
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={isMobileDrawerOpen}
        onClick={() => setMobileDrawerOpen(!isMobileDrawerOpen)}
        className="mobile-only dn-icon-button"
      >
        <Icon name="menu" size={22} />
      </button>

      <a href="/today" className="dn-brand">
        <img src={`/brand/daynori-logo${inverse}.svg`} alt="Daynori" width={111} height={32} />
      </a>

      <div role="toolbar" aria-label="Quick actions" className="daynori-header-toolbar">
        <TourTarget id="shell.search">
          <button
            type="button"
            id="global-search-btn"
            aria-label="Search items (Shortcut /)"
            onClick={() => openModal('search')}
            className="dn-icon-button dn-search-button"
          >
            <Icon name="search" size={20} />
            <span className="desktop-only">Search</span>
            <kbd className="desktop-only">/</kbd>
          </button>
        </TourTarget>

        <TourTarget id="shell.create">
          <button
            type="button"
            id="global-create-btn"
            aria-label="Create item (Shortcut C)"
            onClick={() => openModal('create')}
            className="dn-icon-button"
          >
            <Icon name="plus" size={22} />
          </button>
        </TourTarget>

        <TourTarget id="shell.assistant">
          <button
            type="button"
            id="global-assistant-btn"
            data-testid="global-assistant-btn"
            onClick={() => nori.open()}
            className="desktop-only dn-primary-button"
          >
            Tell Nori
          </button>
        </TourTarget>

        <button
          type="button"
          id="global-theme-toggle"
          className="desktop-only dn-icon-button"
          aria-label={`Switch to ${themeMode === 'light' ? 'dark' : 'light'} theme`}
          onClick={toggleTheme}
        >
          <Icon name={themeMode === 'light' ? 'moon' : 'sun'} size={20} />
        </button>

        <button
          type="button"
          id="global-account-btn"
          aria-label="Account and workspace profile"
          onClick={() => openModal('account')}
          className="dn-icon-button"
        >
          <Icon name="user" size={22} />
        </button>
      </div>
    </header>
  );
};
