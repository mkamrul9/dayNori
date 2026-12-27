import React from 'react';
import Link from 'next/link';

export const metadata = { title: 'Terms — Daynori' };

export default function TermsPage() {
  return (
    <div className="dn-page dn-legal">
      <header className="dn-page-head">
        <h1>Terms of use</h1>
      </header>

      <h2>What Daynori does</h2>
      <p>
        Daynori keeps your notes, tasks, routines, events, expenses, journal and files, and reminds
        you about them. It is free, and there is nothing to buy.
      </p>
      <p>
        Not part of Daynori today: the document vault, shared rooms and chat, an AI chat service,
        paid plans, and Google Drive.
      </p>

      <h2>Your account and content</h2>
      <ul>
        <li>Your content stays yours. Daynori stores it only to show it back to you.</li>
        <li>Keep your password to yourself, and tell us if someone else may have used it.</li>
        <li>Do not use Daynori for anything illegal, or to store other people’s data unfairly.</li>
        <li>
          You can leave at any time from Settings or the{' '}
          <Link href="/account-deletion">account deletion page</Link>.
        </li>
      </ul>

      <h2>Please keep in mind</h2>
      <ul>
        <li>
          An alarm can fail if your phone is off, silenced, or blocks notifications. Do not rely on
          Daynori alone for medicine, travel or emergencies.
        </li>
        <li>Keep your own copy of important documents.</li>
        <li>This is an early version, so it can be slow or unavailable at times.</li>
      </ul>

      <p>
        See also <Link href="/privacy">Privacy</Link> and <Link href="/support">Support</Link>.
      </p>
    </div>
  );
}
