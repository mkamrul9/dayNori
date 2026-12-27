'use client';

import React, { useEffect } from 'react';
import { RouteAnnouncer, SkipLink } from '@daynori/ui-web';
import { Toaster } from '../feedback/Toaster';
import { AccountGate } from './AccountGate';
import { AppBottomNav } from './AppBottomNav';
import { AppHeader } from './AppHeader';
import { AppModals } from './AppModals';
import { AppSidebar } from './AppSidebar';
import { AppStatusBanners } from './AppStatusBanners';
import { FirstLoginOnboardingGate } from './FirstLoginOnboardingGate';
import { useShell } from './ShellContext';
import { NoriProvider } from '../nori/NoriContext';
import { NoriCompanion } from '../nori/NoriCompanion';
import { AlarmRinger } from '../nori/AlarmRinger';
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
            <AccountGate>{children}</AccountGate>
          </main>
        </div>

        <AppBottomNav />
        <AppStatusBanners />
        <AlarmRinger />
        <NoriCompanion />
        <AppModals />
        <Toaster />
        <TourCoachmark />
      </div>
    </NoriProvider>
  );
};
