'use client';

import React, { useEffect } from 'react';
import { RouteAnnouncer, SkipLink } from '@daynori/ui-web';
import { AppBottomNav } from './AppBottomNav';
import { AppHeader } from './AppHeader';
import { AppModals } from './AppModals';
import { AppSidebar } from './AppSidebar';
import { PreviewNotice } from './PreviewNotice';
import { AppStatusBanners } from './AppStatusBanners';
import { FirstLoginOnboardingGate } from './FirstLoginOnboardingGate';
import { useShell } from './ShellContext';
import { NoriProvider } from '../nori/NoriContext';
import { AlarmRinger } from '../nori/AlarmRinger';
import { isCorePreview } from '../config/preview';
import { subscribeVisualViewport } from '../browser/visualViewportAdapter';
import { TourCoachmark } from '../tours/TourCoachmark';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { themeMode, routeAnnouncement } = useShell();

  useEffect(() => subscribeVisualViewport(), []);

  return (
    <NoriProvider>
      <div className="daynori-app-root" style={{ display: 'flex', flexDirection: 'column' }}>
        <SkipLink targetId="main-content" label="Skip to main content" themeMode={themeMode} />
        <RouteAnnouncer message={routeAnnouncement} />
        <FirstLoginOnboardingGate />
        <AppHeader />
        {isCorePreview && <PreviewNotice themeMode={themeMode} />}

        <div style={{ display: 'flex', flex: 1, position: 'relative', minWidth: 0 }}>
          <AppSidebar />

          <main
            id="main-content"
            role="main"
            tabIndex={-1}
            className="daynori-main-scroll"
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              outline: 'none',
              boxSizing: 'border-box',
              width: '100%',
              minWidth: 0,
            }}
          >
            {children}
          </main>
        </div>

        <AppBottomNav />
        <AppStatusBanners />
        <AlarmRinger />
        <AppModals />
        <TourCoachmark />
      </div>
    </NoriProvider>
  );
};
