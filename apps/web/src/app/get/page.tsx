'use client';

import React, { useEffect, useState } from 'react';
import { Icon } from '@daynori/ui-web';
import { NoriFigure } from '../../nori/NoriFigure';
import { ANDROID_DOWNLOAD_URL, detectDevice, type DeviceKind } from '../../browser/installTarget';

const IPHONE_STEPS = [
  { icon: 'globe', text: 'Open this page in Safari' },
  { icon: 'upload', text: 'Tap Share, the square with an arrow' },
  { icon: 'plus', text: 'Tap “Add to Home Screen”, then Add' },
];
const ANDROID_STEPS = [
  { icon: 'download', text: 'Download the app with the button above' },
  { icon: 'file', text: 'Open the file. If asked, allow installs from your browser' },
  { icon: 'check', text: 'Tap Install, then open Daynori' },
];

/** One address to share with anyone: it shows the right way in for the phone that opens it. */
export default function GetPage() {
  const [device, setDevice] = useState<DeviceKind>('computer');
  useEffect(() => setDevice(detectDevice(navigator.userAgent, navigator.maxTouchPoints)), []);

  const apple = (
    <section key="apple" className="dn-section" aria-labelledby="get-apple">
      <div className="dn-section-head">
        <h2 id="get-apple">iPhone and iPad</h2>
      </div>
      <Steps steps={IPHONE_STEPS} />
    </section>
  );
  const android = (
    <section key="android" className="dn-section" aria-labelledby="get-android">
      <div className="dn-section-head">
        <h2 id="get-android">Android</h2>
      </div>
      <a className="dn-primary-button dn-get-button" href={ANDROID_DOWNLOAD_URL}>
        <Icon name="download" size={18} /> Download for Android
      </a>
      <Steps steps={ANDROID_STEPS} />
    </section>
  );

  return (
    <div className="dn-page dn-get">
      <header className="dn-sky" data-hour="morning">
        <span className="dn-sky-orb" aria-hidden="true" />
        <NoriFigure mood="wave" size={84} />
        <h1>Get Daynori</h1>
        <p>One link for every phone, tablet and computer. Your account works on all of them.</p>
      </header>
      {device === 'android' ? [android, apple] : [apple, android]}
      <section className="dn-section" aria-labelledby="get-computer">
        <div className="dn-section-head">
          <h2 id="get-computer">Computer</h2>
        </div>
        <a className="dn-soft-button dn-get-button" href="/today">
          Open Daynori here
        </a>
      </section>
    </div>
  );
}

function Steps({ steps }: { steps: { icon: string; text: string }[] }) {
  return (
    <ol className="dn-surface dn-list">
      {steps.map((step) => (
        <li key={step.text} className="dn-row">
          <span className="dn-tone-chip dn-tone-blue">
            <Icon name={step.icon} size={20} />
          </span>
          <span className="dn-setting-text">{step.text}</span>
        </li>
      ))}
    </ol>
  );
}
