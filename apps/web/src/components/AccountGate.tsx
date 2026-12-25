'use client';

import { usePathname } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { accountPlace } from '../navigation/accountPlaces';
import { NoriFigure } from '../nori/NoriFigure';
import { useAuth } from './AuthContext';

/** Soft placeholders in the shape of a page, and an explanation when the server is slow to wake. */
export function PageLoading({ label = 'Loading' }: { label?: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="dn-page dn-loading" role="status" aria-label={label}>
      <i className="dn-bone" data-size="title" />
      <i className="dn-bone" data-size="hero" />
      <i className="dn-bone" />
      <i className="dn-bone" />
      <i className="dn-bone" />
      {slow ? <p>Waking up the server. This can take up to a minute after a quiet spell.</p> : null}
    </div>
  );
}

/** The same placeholders for a list inside a page that is already showing. */
export function LoadingRows({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <div className="dn-loading" role="status" aria-label={label}>
      {Array.from({ length: count }, (_, row) => (
        <i key={row} className="dn-bone" />
      ))}
    </div>
  );
}

/**
 * Pages that hold someone's own things need an account. Until there is one, say so and offer it,
 * instead of showing controls that cannot save anything.
 */
export function AccountGate({ children }: { children: React.ReactNode }) {
  const place = accountPlace(usePathname());
  const { isAuthenticated, isLoading, isSessionUnknown, retrySession, openAuthModal } = useAuth();
  const { workspaceId, isWorkspaceFailed, provisionPersonalWorkspace } = useAuth();
  // Signing in also sets isLoading; the welcome must stay put behind the dialog while it does.
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    if (!isLoading) setChecked(true);
  }, [isLoading]);

  if (!place || (isAuthenticated && workspaceId)) return <>{children}</>;
  if (!checked || (isAuthenticated && !isWorkspaceFailed))
    return <PageLoading label={`Loading ${place.name}`} />;

  if (isSessionUnknown || isAuthenticated)
    return (
      <div className="dn-page dn-gate">
        <NoriFigure mood="sleep" size={96} />
        <h1>Can’t reach Daynori</h1>
        <p>Check your internet connection. Nothing you saved is lost.</p>
        <button
          type="button"
          className="dn-primary-button"
          disabled={isLoading}
          onClick={() => void (isAuthenticated ? provisionPersonalWorkspace() : retrySession())}
        >
          {isLoading ? 'Trying…' : 'Try again'}
        </button>
      </div>
    );

  return (
    <div className="dn-page dn-gate" data-testid="account-gate">
      <NoriFigure mood="wave" size={96} />
      <h1>{place.title}</h1>
      <p>{place.detail}</p>
      <div className="dn-gate-actions">
        <button
          type="button"
          className="dn-primary-button"
          onClick={() => openAuthModal({ tab: 'signup' })}
        >
          Create a free account
        </button>
        <button type="button" className="dn-soft-button" onClick={() => openAuthModal()}>
          Sign in
        </button>
      </div>
    </div>
  );
}
