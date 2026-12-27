# Phase 132: Nori capture, alarms, voice, widget, and Daylight identity

- Status: **complete for the local implementation**. This is not a release, a deployment, or a new candidate.
- Selected by the owner on 2026-12-25: one place to say anything, alarms set from the same sentence, voice, a home-screen widget, new colours, and a calmer interface.
- Branch: `codex/free-core-preview`. Unrelated working-tree edits, including the untracked Phase 130 and `phase132-capacity` drafts, were left alone and are not in this commit.
- Decisions: [ADR 0132](../decisions/0132-nori-capture-alarms-voice-widget-and-daylight-identity.md).

## Delivered locally

- **Nori.** `packages/domain` reads a message on the device and splits it into tasks, events, routines, expenses, notes and journal entries. `packages/sync` files them through the normal offline-first engine, with undo, changing the type, and a question when an amount is missing. Web and Android share the conversation and its wording.
- **Alarms.** The same message creates the reminder. The rule has a client-chosen ID, so a retry cannot create a second alarm. The chat distinguishes set, not set, possibly late, and silenced.
- **Voice.** Android's system speech screen and the browser's speech recognition. Daynori does not record or store the audio.
- **Widget.** Android home-screen widget with a write button, a talk button, and an optional line with today's count and next alarm. No titles leave the encrypted database.
- **Identity.** Sky blue and sun yellow tokens, logo, icons, splash, offline pages, and widget.
- **Simpler screens** on web and Android. Android's signed-out sample records and developer "State Preview" control were replaced by a welcome screen.

## Faults found and fixed

- Repeating reminders ended after 14 days because nothing called the replenish step.
- A reminder on a task with a date but no time returned HTTP 500.
- The notification detail level chosen in Settings was not applied.
- Android Today showed undated and future tasks as due today, printed times in UTC, omitted calendar events, and did not redraw after a sync.
- Android sheets collapsed when the keyboard opened, which hid the password field at sign-in.
- Android's top padding multiplied dp by the pixel ratio and left a blank strip above the header.
- Each web page asked the server three times whether the person is an operator.
- Android Plan worked in UTC, so due times were wrong and an event created there was saved at the wrong hour.
- Android Library listed tasks and events as notes and showed an invented "15 MB of 50 MB" storage figure.
- Android full-screen pages such as Settings drew under the status bar, and dark mode did not follow the phone.
- A widget tap was lost when Android had to start the app first.
- Starting the Android app offline erased the saved sign-in, and lapsed access tokens were renewed only at restart.
- Dark mode on Android hid small icons, because an icon without a colour was always dark.
- Partial edits could overwrite unrelated fields during sync.

## Verification (2026-12-25, Windows 11, Node 24.21.0)

| Check | Result |
| --- | --- |
| `vitest run tests/unit packages apps` | 884 of 885 passed |
| `vitest run tests/integration` with `.env` | 982 of 982 passed |
| `vitest run tests/security tests/contract tests/e2e` with `.env` | 324 of 325 passed; the two archive tests in Phase 118 pass only with Windows `tar` first in `PATH` |
| `tsc --noEmit` in web, mobile, API, worker | clean |
| `eslint .` | one error, in an unchanged file |
| `pnpm --filter @daynori/web build` | succeeded |
| `node scripts/validate-planning.mjs`, `node scripts/check-brand-assets.mjs` | passed |

Failures that existed before this phase and were left alone:

- `apps/api/src/api.test.ts`, rate limiting: it calls `/v1/health`, which Phase 124 exempted from the limiter.
- `phase102`, `PUB-REHEARSAL-07`: a sentence is missing from the publication record.
- `apps/api/src/config/trustedProxies.ts:83`: `prefer-const`.
- `tests/release`: 45 of 52 passed. The seven failures (phases 122, 123, 128, 130) compare the tree with frozen candidate rc6 or rc5 records.

Checked by hand:

- **Browser.** The owner's sentence, with its spelling slips, filed the meeting for the next day at 10:00 with an alarm at 9:30. A test alarm rang with its title. Phone and desktop sizes, light and dark.
- **Android 15 emulator, release-mode test build.** Sign-in, Today, Plan, Calendar, Library, Journal and Settings in light and dark. An alarm rang on the minute with the app's process ended. Alarms created on the web were scheduled on the phone. The widget opened Nori with the app closed. After a restart without internet the account and data reopened, a task was saved, and its alarm set itself within about 12 seconds of reconnecting.

## Not verified

- Speech with a real microphone, Snooze on Android, and any physical phone.
- Web push with the browser closed; no VAPID keys are configured.
- iOS. There is no widget or alarm work for it.
- Load. [ADR 0127](../decisions/0127-authenticated-transactional-capacity-and-pool-saturation.md) still limits the free tier to about 30 people at once.
