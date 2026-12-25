import type { Metadata, Viewport } from 'next';
import React from 'react';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import './globals.css';
import './shell.css';
import './nori.css';
import { AuthProvider } from '../components/AuthContext';
import { ShellProvider } from '../components/ShellContext';
import { TourProvider } from '../tours/TourContext';
import { AppShell } from '../components/AppShell';
import { THEME_MODE_COOKIE, parseThemeMode } from '../components/themePreference';

export const metadata: Metadata = {
  title: 'Daynori — Your day, gathered',
  description:
    'A customizable home for notes, routines, tasks, journals, files, and everyday life.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = { themeColor: '#1D5BD0' };

/**
 * Opt the tree into dynamic rendering so middleware CSP nonces can be applied to scripts.
 * Static prerender cannot inject per-request nonces (Next.js 15 CSP guide).
 */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const themeMode = parseThemeMode((await cookies()).get(THEME_MODE_COOKIE)?.value);
  return (
    <html lang="en" data-theme={themeMode} style={{ colorScheme: themeMode }}>
      <body>
        <AuthProvider>
          <ShellProvider initialThemeMode={themeMode}>
            <TourProvider>
              <AppShell>{children}</AppShell>
            </TourProvider>
          </ShellProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
