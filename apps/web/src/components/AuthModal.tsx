'use client';

import React, { useEffect, useState } from 'react';
import { Button, Dialog, Feedback, TextField } from '@daynori/ui-web';
import { useAuth } from './AuthContext.js';
import { useShell } from './ShellContext.js';

type Tab = 'signin' | 'signup' | 'recover';

export function AuthModal() {
  const {
    isAuthModalOpen,
    authRequest,
    closeAuthModal,
    signIn,
    signUp,
    recoverPassword,
    isLoading,
  } = useAuth();
  const { themeMode } = useShell();
  const [activeTab, setActiveTab] = useState<Tab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthModalOpen) setActiveTab(authRequest?.tab ?? 'signin');
  }, [isAuthModalOpen, authRequest]);

  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setPassword('');
    setSubmitting(false);
  }, [isAuthModalOpen, activeTab]);

  const handleClose = () => {
    setPassword('');
    closeAuthModal();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || isLoading) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      if (activeTab === 'signin') {
        const res = await signIn(email, password);
        if (!res.success) {
          const raw = res.error || '';
          // Never present cold/outage failures as invalid credentials.
          if (/unavailable|network|timeout|5\d\d/i.test(raw)) {
            setErrorMsg('Sign-in is temporarily unavailable. Try again shortly.');
          } else if (/rate|too many/i.test(raw)) {
            setErrorMsg('Too many sign-in attempts. Wait and retry.');
          } else if (/verif|confirm/i.test(raw)) {
            setErrorMsg('Verify your email, then return here to sign in.');
          } else {
            setErrorMsg(raw || 'Invalid email or password.');
          }
        } else {
          setPassword('');
        }
      } else if (activeTab === 'signup') {
        const res = await signUp(email, password, displayName || undefined);
        if (!res.success) {
          const raw = res.error || '';
          setErrorMsg(
            /unavailable|network|timeout/i.test(raw)
              ? 'Account creation is temporarily unavailable. Try again shortly.'
              : raw || 'Failed to create account.'
          );
        } else {
          setPassword('');
          setSuccessMsg(
            res.requiresVerification
              ? `We sent an email to ${email.trim()}. Tap the button in it, then sign in here. No email? Look in spam.`
              : 'Your account is ready.'
          );
          if (!res.requiresVerification) {
            // This server does not ask for confirmation, so there is no email to wait for.
            await signIn(email, password);
          }
        }
      } else if (activeTab === 'recover') {
        const res = await recoverPassword(email);
        if (!res.success) {
          const raw = res.error || '';
          // Same generic copy whether or not the account exists.
          setErrorMsg(
            /unavailable|network|timeout/i.test(raw)
              ? 'Recovery is temporarily unavailable. Try again shortly.'
              : 'If an account exists for that email, recovery instructions were sent.'
          );
        } else {
          setSuccessMsg('If an account exists for that email, recovery instructions were sent.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isAuthModalOpen}
      onClose={handleClose}
      title={
        activeTab === 'signin'
          ? 'Welcome back'
          : activeTab === 'signup'
            ? 'Create your account'
            : 'Reset your password'
      }
      description={
        activeTab === 'recover'
          ? 'We’ll email you a link to choose a new one.'
          : (authRequest?.reason ?? 'One account keeps your day the same on every device.')
      }
      themeMode={themeMode}
    >
      <div className="dn-auth-tabs" role="group" aria-label="Account actions">
        {(
          [
            { id: 'signin', label: 'Sign in' },
            { id: 'signup', label: 'Create account' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            disabled={isLoading || submitting}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {errorMsg && <Feedback severity="danger" message={errorMsg} themeMode={themeMode} />}
      {successMsg && <Feedback severity="success" message={successMsg} themeMode={themeMode} />}
      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16, marginTop: 16 }}>
        <TextField
          label="Email Address"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@domain.com"
          themeMode={themeMode}
          disabled={isLoading || submitting}
        />
        {activeTab === 'signup' && (
          <TextField
            label="Display Name (Optional)"
            autoComplete="name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            themeMode={themeMode}
            disabled={isLoading || submitting}
          />
        )}
        {activeTab !== 'recover' && (
          <TextField
            label="Password"
            type="password"
            required
            autoComplete={activeTab === 'signin' ? 'current-password' : 'new-password'}
            minLength={activeTab === 'signup' ? 8 : undefined}
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            themeMode={themeMode}
            disabled={isLoading || submitting}
          />
        )}
        <Button type="submit" loading={isLoading || submitting} themeMode={themeMode}>
          {activeTab === 'signin'
            ? 'Sign In'
            : activeTab === 'signup'
              ? 'Create Account'
              : 'Send Recovery Link'}
        </Button>
        {activeTab === 'signin' && (
          <button
            type="button"
            className="dn-text-button"
            onClick={() => setActiveTab('recover')}
            disabled={isLoading || submitting}
          >
            Forgot your password?
          </button>
        )}
      </form>
    </Dialog>
  );
}
