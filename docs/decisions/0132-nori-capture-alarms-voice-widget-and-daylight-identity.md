# ADR 0132: Nori capture, exact alarms, voice, home-screen widget, and Daylight identity

- Status: Accepted by owner direction on 2026-12-25.
- Supersedes: the palette in [ADR 0131](0131-cool-slate-indigo-visual-refresh.md), and the ban on `SCHEDULE_EXACT_ALARM` in [ADR 0034](0034-android-notifications-and-device-schedules.md), [ADR 0085](0085-native-android-reminder-and-notification-readiness.md) and [ADR 0116](0116-native-android-release-verification-and-physical-hardware-audit.md).

## Context

The owner wants one place to say anything ("tomorrow I have a meeting at 10 am, set alarm notification at 9.30 am") and have Daynori file it, set the alarm, and ring at that minute. The owner also asked for voice, a home-screen widget, a calmer interface, and new colours.

## Decision

1. **On-device reader first.** `packages/domain/src/smartCapture.ts` turns a message into tasks, events, routines, expenses, notes and journal entries without a network or model. Items are filed at once and can be undone or moved. A missing amount is asked for, never invented. `NoriConversation` has an optional `interpretRemotely` hook, which is not connected; using a language model still needs the owner's provider, key, budget and consent decisions under [ADR 0090](0090-ai-provider-consent-privacy-and-operating-decisions.md).
2. **An alarm is never claimed unless it exists.** The item is saved and synced first, then a reminder rule is created with a client-chosen ID so that a retry cannot ring twice. The chat separately reports an alarm that is not set, one that may be late, and one that notifications settings will silence.
3. **Exact alarms on Android.** The manifest declares `SCHEDULE_EXACT_ALARM`. A person grants it in system settings and can revoke it; without it, alarms still ring but may be a few minutes late, and the chat says so. `USE_EXACT_ALARM` stays excluded, because Google Play reserves it for clock and calendar apps.
4. **Voice.** Android uses the system speech screen, so Daynori neither records nor stores audio. Browsers use their own speech service, which may be online, and the interface says so while listening. Vault pages keep the microphone denied.
5. **Widget.** The Android widget opens Nori to type or talk. It shows only how many things are left today and the next alarm time. Titles stay in the encrypted database.
6. **Native code** lives in the local Expo module `apps/mobile/modules/daynori-device`, found by autolinking. Generated `android/` output remains out of Git.
7. **Daylight identity.** Sky blue `#1D5BD0` for actions, sun yellow `#FFB81C` in the mark, near-white pages, and green for success. The D mark is an upright bar (the day) and a rising half sun.

8. **Android reopens offline.** This applies [ADR 0077](0077-trusted-device-offline-boot-and-session.md) to the native app. A saved sign-in is wiped only when the provider rejects it. With no answer (no connection, timeout, rate limit, server fault), the app opens the account's own encrypted database, and every server request is still authorized by the server. A revocation is therefore noticed only once the phone is online.

## Consequences


- On the web, an alarm rings with Daynori closed only if this browser is subscribed to push, which needs VAPID keys and the worker in the deployment. Otherwise it rings while Daynori is open.
- Lock-screen text stays generic unless a person chooses detailed notifications in Settings. That choice now takes effect; it was previously ignored.
- Repeating reminders are extended whenever a device lists them. A device that is not opened for 14 days stops receiving new ones.
- Release candidate rc6 predates this work. A new candidate, a Play permission review, and physical-device checks are needed before release.
- A new alarm needs a connection to be set. If the app is closed before one returns, the item is kept but the alarm is not set; the chat says so at the time.
