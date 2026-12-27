'use client';

import React, { useState } from 'react';
import { Button, Feedback, TextField } from '@daynori/ui-web';
import { useAuth } from '../../components/AuthContext';
import { useShell } from '../../components/ShellContext';
import { NoriFigure } from '../../nori/NoriFigure';
import { useEmailLinkToken } from '../../auth/useEmailLinkToken';

/** The "forgot password" email opens this. */
export default function ResetPasswordPage() {
  const { redeemEmailLink, openAuthModal, isLoading } = useAuth();
  const { themeMode } = useShell();
  const token = useEmailLinkToken();
  const [password, setPassword] = useState('');
  const [state, setState] = useState<'ask' | 'working' | 'done' | 'expired'>('ask');
  const [error, setError] = useState<string | null>(null);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;
    setState('working');
    setError(null);
    const result = await redeemEmailLink('reset-password', { token, newPassword: password });
    setState(result.success ? 'done' : result.expired ? 'expired' : 'ask');
    if (result.success) setPassword('');
    else if (!result.expired) setError(result.error ?? null);
  };

  if (state === 'done')
    return (
      <div className="dn-page dn-gate" role="status">
        <NoriFigure mood="happy" size={96} />
        <h1>Password changed</h1>
        <p>Sign in with your new password, here and on your other devices.</p>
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
        <p>Links work once and only for a short time. We can send you a new one.</p>
        <button
          type="button"
          className="dn-primary-button"
          onClick={() => openAuthModal({ tab: 'recover' })}
        >
          Send a new link
        </button>
      </div>
    );

  return (
    <div className="dn-page dn-gate">
      <NoriFigure mood="wave" size={96} />
      <h1>Choose a new password</h1>
      <p>Use at least 8 characters. You’ll be signed out on your other devices.</p>
      <form onSubmit={(event) => void save(event)} className="dn-gate-form">
        {error && <Feedback severity="danger" message={error} themeMode={themeMode} />}
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          themeMode={themeMode}
          disabled={state === 'working'}
        />
        <Button
          type="submit"
          loading={state === 'working'}
          disabled={!token || isLoading}
          themeMode={themeMode}
        >
          Save password
        </Button>
      </form>
    </div>
  );
}
