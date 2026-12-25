import React from 'react';
import Link from 'next/link';

/** Who runs this deployment. Set both before a public release; stores require them. */
const OPERATOR = process.env['DAYNORI_OPERATOR_NAME'];
const CONTACT = process.env['DAYNORI_CONTACT_EMAIL'];

export const metadata = { title: 'Privacy — Daynori' };

export default function PrivacyPage() {
  return (
    <div className="dn-page dn-legal">
      <header className="dn-page-head">
        <h1>Privacy</h1>
      </header>
      <p>
        Daynori stores what you write and upload so it can show it back to you on your devices.
        There are no ads, no analytics trackers, and your content is not sold or used for
        advertising.
      </p>

      <h2>What is stored</h2>
      <ul>
        <li>Your email address, the name you choose, and what is needed to keep you signed in.</li>
        <li>
          What you add: notes, tasks, routines, events, expenses, journal entries, folders, photos,
          files, and voice recordings you attach.
        </li>
        <li>Your settings, and the alarms you set.</li>
        <li>
          If you allow notifications, an address for your device so reminders can reach it. Turning
          notifications off stops them.
        </li>
        <li>
          Short technical logs, such as the time and result of a request. They do not contain what
          you write.
        </li>
      </ul>

      <h2>Talking to Nori</h2>
      <p>
        Nori sorts your messages on your own device. When you speak, your phone or browser turns the
        sound into text, and may use its maker’s online service to do it. Daynori receives only the
        text.
      </p>

      <h2>Where it is kept</h2>
      <p>
        Accounts, content and files are kept with Supabase. The app is served by Render. Both
        process data only to run Daynori. A copy of your recent items is also kept on each device
        you sign in to, so the app works offline.
      </p>
      <p>
        Data is encrypted while it travels. It is not end-to-end encrypted, so the operator of the
        service could technically read it. Locking your screen does not encrypt your data.
      </p>

      <p>
        Not part of Daynori today: the document vault, shared rooms and chat, an AI chat service,
        paid plans, and Google Drive.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>
          Export everything from <Link href="/settings/privacy">Settings, Privacy and data</Link>.
        </li>
        <li>
          Delete your account and its content in the app, or from the{' '}
          <Link href="/account-deletion">account deletion page</Link>. After that, a record with no
          personal content is kept so a restored backup cannot bring your data back.
        </li>
      </ul>

      <h2>Who to contact</h2>
      {OPERATOR && CONTACT ? (
        <p>
          Daynori is run by {OPERATOR}. Write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a> about
          your data.
        </p>
      ) : (
        <p>
          This is a test version. The operator’s name and email will be listed here before the
          public release. Until then, use the <Link href="/support">support form</Link>.
        </p>
      )}
    </div>
  );
}
