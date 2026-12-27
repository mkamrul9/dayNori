'use client';

import React, { useState } from 'react';
import { useAuth } from '../../components/AuthContext';
import { NoriFigure } from '../../nori/NoriFigure';
import { useEmailLinkToken } from '../../auth/useEmailLinkToken';

/** The sign-up email opens this. It waits for a tap, because some mail apps open links by themselves. */
export default function ConfirmEmailPage() {
  const { redeemEmailLink, openAuthModal, isLoading } = useAuth();
  const token = useEmailLinkToken();
  const [state, setState] = useState<'ask' | 'working' | 'done' | 'expired'>('ask');
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (!token) return;
    setState('working');
    setError(null);
    const result = await redeemEmailLink('confirm-email', { token });
    setState(result.success ? 'done' : result.expired ? 'expired' : 'ask');
    if (!result.success && !result.expired) setError(result.error ?? null);
  };

  if (state === 'done')
    return (
      <div className="dn-page dn-gate" role="status">
        <NoriFigure mood="happy" size={96} />
        <h1>You’re all set</h1>
        <p>Your email is confirmed. Go back to the Daynori app, or sign in here.</p>
        <button type="button" className="dn-primary-button" onClick={() => openAuthModal()}>
          Sign in
        </button>
      </div>
    );

  if (state === 'expired' || token === null)
    return (
      <div className="dn-page dn-gate" role="status">
        <NoriFigure mood="sleep" size={96} />
        <h1>This link no longer works</h1>
        <p>
          It may be old or already used. Try signing in. If that fails, create your account again.
        </p>
        <div className="dn-gate-actions">
          <button type="button" className="dn-primary-button" onClick={() => openAuthModal()}>
            Sign in
          </button>
          <button
            type="button"
            className="dn-soft-button"
            onClick={() => openAuthModal({ tab: 'signup' })}
          >
            Create account
          </button>
        </div>
      </div>
    );

  return (
    <div className="dn-page dn-gate">
      <NoriFigure mood="wave" size={96} />
      <h1>Welcome to Daynori</h1>
      <p>One tap and your account is ready.</p>
      {error && <p role="alert">{error}</p>}
      <button
        type="button"
        className="dn-primary-button"
        disabled={!token || isLoading || state === 'working'}
        onClick={() => void confirm()}
      >
        {state === 'working' ? 'Confirming…' : 'Confirm my email'}
      </button>
    </div>
  );
}
