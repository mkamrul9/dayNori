# Phase 133: Features on, custom file folders, wandering Nori, and one install link

- Status: **complete for the implementation**. No store submission was made.
- Selected by the owner on 2026-12-25: every feature on, no testing banner, their own file folders, a mascot, an easy tutorial, a modern look, one link for Android and iPhone, and whatever the Play Store needs.
- Branch: `codex/free-core-preview`. Unrelated working-tree edits were left alone and are not in this commit.
- Decisions: [ADR 0133](../decisions/0133-features-on-files-mascot-and-install-link.md).

## Delivered

- **Features on.** The build-time preview flag and the banner are gone from web and Android. The server reports what is connected, and the apps read it.
- **Files.** Folders with custom names, eight colours and sixteen icons, up to five levels deep; starter sets such as Government and Private; several uploads at once with progress; preview, download, and delete with a confirmation. Web and Android.
- **Nori.** A mascot that walks, hops onto cards, waves, naps and gives tips. It can be dragged, tapped or switched off, and stands still with reduced motion.
- **Guide.** Six short steps led by Nori, replayable from Settings.
- **Look and motion.** New Today header, floating navigation, coloured places, softer corners, page and window transitions, redesigned Settings and sign-in.
- **One link.** `/get` shows the right install steps on Android, iPhone, iPad and computers.
- **Play Store preparation.** [Checklist, listing and data-safety answers](../release/play/README.md), icon, feature graphic, signed-bundle workflow, upload-key script.
- **Public pages.** Privacy, terms, account deletion and support say what is true today in plain words.

## Faults found and fixed

- The web proxy decoded request bodies as text, which would have damaged photos and documents.
- Web uploads needed a separate cross-origin setting on the API. They now use the site's own address.
- The file window said "Verified Clean" even when only the type and signature were checked. It now says "Checked".
- The item list never sent file names, so every file read "File" after a refresh.
- One tap deleted a file for good. It now asks once, and says so if the deletion fails.
- Deleted files left their stored bytes behind until a worker ran.
- Listing a person's workspaces called the access check for every workspace in the system. With 11,685 workspaces it took 2.8 seconds on the test computer; it now takes 11 ms and returns the same rows. Access rules are unchanged.
- Deleting an account read every item in the system. Migration `00081` adds the missing indexes, and only indexes. Confirming a deletion went from 9.0 to 3.1 seconds on the test computer, and no table is scanned in full any more.
- One pattern in Nori's sentence reader slowed down with the square of the message length.
- Windows clipped their right edge and focus rings when they scrolled.

## Verification (2026-12-25, Windows 11, Node 24.21.0)

The computer was short of memory and shared with other work, so the full runs below had time-outs. Every file that failed was run again on its own.

| Check                                                                       | First full run        | After fixes and reruns                           |
| --------------------------------------------------------------------------- | --------------------- | ------------------------------------------------ |
| `vitest run tests/unit --maxWorkers=2`                                      | 232 of 233            | the one failure, an outdated style check, passes |
| `vitest run packages apps --maxWorkers=2`                                   | 668 of 674            | five fixed; one older failure remains (below)    |
| `vitest run tests/integration` with `.env`                                  | 963 of 982, 3 skipped | all seven affected files pass                    |
| `vitest run tests/security tests/contract tests/e2e` with `.env`            | 321 of 325            | three fixed; one older failure remains (below)   |
| `tsc --noEmit` in web, mobile, API                                          | clean                 |                                                  |
| `eslint` on every changed source file                                       | clean                 |                                                  |
| `next build` in `apps/web`                                                  | succeeded             |                                                  |
| `node scripts/validate-planning.mjs`, `node scripts/check-brand-assets.mjs` | passed                |                                                  |

The account-deletion file (`phase36`) passes alone, and passed 20 of 20 with `--testTimeout=30000`. At the normal 5-second limit it can still time out on this computer when other suites run beside it. The search benchmark needed `--testTimeout=240000`: its setup refreshes statistics on 848,000 items left by earlier load tests. Searches took 0.15 to 0.26 seconds once warm.

`tests/release`: 45 of 52 passed. The seven failures compare the tree with frozen candidates, and are the same seven as before this phase.

Failures that existed before this phase and were left alone:

- `apps/api/src/api.test.ts`, rate limiting: it calls `/v1/health`, which Phase 124 exempted from the limiter.
- `phase102`, `PUB-REHEARSAL-07`: a sentence is missing from the publication record.

Checked by hand on the production web build with a synthetic local account and in-memory storage:

- Added the Government set, renamed it, changed its colour, uploaded a PNG, previewed it, fetched it back at the same byte size, and deleted it. An `.exe` was refused with a reason. Removing a folder kept the file inside it.
- Today, Settings, Files and the guide at 375 × 812, 768 × 1024 and 1280 × 800, in light and dark.

## Follow-up: prompts, messages, loading and dead controls (2026-12-26)

The owner reported buttons that did nothing when signed out, no messages, and features that were not built. A script opened every main page in Chrome, pressed each button, and recorded the ones that changed nothing.

| Check                                                                                                                                                                                               | Result                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every button on 16 pages, signed in, local production build, pressed over several short runs                                                                                                        | no dead buttons; only options that were already selected, and Nori, which needs a real pointer                                                              |
| Each of the 7 Create choices, from Today and from its own page                                                                                                                                      | each opens its form. The file picker needs a real tap in some browsers, so "Add files" is focused as well                                                   |
| Saved a task, routine, note, journal entry and folder                                                                                                                                               | each showed a message and was still there after a reload                                                                                                    |
| `vitest run` on `apps/mobile/src`                                                                                                                                                                   | 152 of 152                                                                                                                                                  |
| `vitest run tests/unit`                                                                                                                                                                             | 231 of 233; two outdated layout checks were updated and pass                                                                                                |
| `vitest run packages apps/web`                                                                                                                                                                      | 428 of 429; a new test's own pattern was corrected and passes                                                                                               |
| `vitest run tests/security` with `.env`                                                                                                                                                             | 219 of 219                                                                                                                                                  |
| `vitest run tests/e2e tests/contract` with `.env`                                                                                                                                                   | 103 of 106: the older `PUB-REHEARSAL-07` failure, and two archive checks that fail under Git Bash's `tar` and pass (6 of 6 in the file) with Windows' `tar` |
| Signed-in walk-through on an Android 15 emulator (GitHub run 51876941942, animations off)                                                                                                           | 19 of 19 steps, no logged errors; it showed the wrong folder name in a file's details, fixed afterwards                                                     |
| The same walk-through on the released commit `7c01219` (GitHub run 51879024757)                                                                                                                     | 19 of 19 steps, no logged errors, folder name correct                                                                                                       |
| Every button signed out on 17 pages, local production build                                                                                                                                         | no dead buttons; only already selected options, and Nori, which opened sign-in with a real click                                                            |
| Correction: the first two button runs opened `/calendar`, which does not exist. `/plan/calendar`, `/review`, `/settings/help`, `/account-deletion`, `/privacy` and `/terms` were pressed afterwards | no dead buttons                                                                                                                                             |
| `tsc --noEmit` in web and mobile, `eslint` on changed files                                                                                                                                         | clean                                                                                                                                                       |

The first signed-in run was thrown away: the script had not waited for pages to load. Fixing the script showed a real fault, now fixed: pages asked for the person's space before the security token arrived.

## Storage without a key, and replies after the save (2026-12-26, ADR 0134)

| Check                                                                      | Result                                                                                                                                                     |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vitest run tests/integration/database-file-storage.test.ts`               | 9 of 9: add, open, no overwrite, cancel, delete undone and saved, four at once, clean-up, limits, no direct table access                                   |
| `vitest run tests/integration/reply-after-commit.test.ts`                  | 3 of 3; with the old notes route 2 fail, one of them answering 201 for a note that was not kept                                                            |
| All `tests/integration`, core journeys and `apps/api` tests, in two halves | 1053 of 1054; the older rate-limit check in `apps/api/src/api.test.ts` still fails                                                                         |
| Migration `00082` alone on a throwaway database holding `00001` to `00074` | applied, second run refused, service logins unchanged                                                                                                      |
| Real browser, local production build with database storage                 | a photo and a 9 MB PDF added in about a second and opened identical to the originals; an 11 MB PDF refused with the reason; both deleted and no bytes left |

Core journeys 3, 8 and 11 failed now and then before the reply fix. The hosted database and service
were not changed by these checks.

**Turned on for the hosted preview** the same day, after the owner approved it. The database held
updates `00001` to `00076` and used 19 MB. Only `00082` was added, with its checksum recorded; service
logins were unchanged and no login can read the table directly. `DAYNORI_FILE_STORAGE=database` and
`DAYNORI_FILE_CHECKS=basic` were added to the API service. Signed in on the live site, a 3.9 KB picture
was added, was still there after a reload, opened byte for byte identical, and was deleted; the database
then held no file rows, no bytes and no counted usage.

**Phone app `preview-2026-12-26-files`,** built from `3dc6c63` (GitHub run 51960415309). The signed-in
walk-through on an Android 15 emulator (run 51960419666) passed 20 of 20 steps with no logged errors,
including adding a PDF and refusing an 11 MB one with the reason. It used the emulator's own test
server, not the hosted one. The published download matches the built file
(SHA-256 `1d6b36a791e353ae56bb46c93fa4df945175d79f19a8c381a775701e2f3f87b2`).

## Time zones, open source and first steps (2026-12-27, ADR 0135)

- **Time zones.** Every account stayed on UTC because no app said where it was. The first device to open an
  account now names its zone (`accountTimeZone` in `packages/domain/src/invariants.ts`). Phase 10
  integration and domain tests: 19 of 19. App sign-in tests: 53 of 53. Items already saved at a wrong time
  stay as they were stored.
  The phone walk-through passed 27 of 27 steps on an emulator set to Asia/Dhaka (run 52140933212).
- **Phone app `preview-2026-12-28`,** built from `a043076` (run 52148944150), has the time fix. Full-screen
  pages now cover the bottom bar, which showed over them but could not be tapped. The walk-through (run 52148937122) passed 28 of 28 steps with no logged errors, on an emulator with its own test server. The
  published download matches the built file
  (SHA-256 `9f85b3f06bdd9c0d469df151d85b16b5b2755c118770f05a04d21e386310b089`).
- **Security.** Next.js 15.5.31. `node scripts/audit-dependencies.mjs` still lists 44 high or critical
  reports. 43 are in phone build and test tools. One is `zod`, whose fix is a new major version. No
  exceptions were added, so the Security check on GitHub stays red until they are updated.
- **Worker.** `pollAndProcessNextJob` never released its connection when no job was due. An empty database
  showed it. `apps/worker/src/emptyQueue.test.ts` covers it.
- **First steps.** `pnpm install`, `pnpm local:setup` and `pnpm local:start` work from a fresh clone, on
  Windows with an installed PostgreSQL and on GitHub's Linux with Docker.
- **GitHub checks.** They stopped at `format:check` on every run before. They now run the unit, integration,
  security and contract tests on an empty PostgreSQL 17. Two tests of files that exist on one computer only
  are skipped there. Three phase 130 documents are listed in the roadmap but were never added, so
  `validate:planning` reports without blocking.

## Links in emails (2026-12-28)

The sign-up email led to the home page, and the password email could not change a password: no page did
either job. `/confirm-email` and `/reset-password` now do. Both wait for a tap, because some mail apps
open links by themselves and a link works once. Neither signs anyone in.

| Check                                                                                                             | Result                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vitest run apps/web/src/auth.test.ts apps/web/src/emailLinks.test.ts apps/web/src/navigation packages/contracts` | 52 of 52                                                                                                                                                   |
| Local production build in a browser, with the link printed instead of emailed                                     | account made, confirmed, second use refused; new password saved at phone width, old one refused (401), new one accepted (200); token gone from the address |

Not checked yet: a real email from the hosted server. It needs the owner's email account.

Until then the owner chose to turn off "Confirm email" in the hosted Supabase project (2026-12-28), so
people outside the team can join. The cost: addresses are not checked, fake accounts are easier, and
people outside the team cannot reset a password. Sign-up now signs a person in when the service asks for
no confirmation.
Checked on the live site with one made-up account: signed in at once, and a task was still there after a
reload. `vitest run apps/web`: 85 of 85. `vitest run apps/mobile/src`: 185 of 185, plus one new sign-up test.

**Phone app `preview-2026-12-28-2`,** built from `c133d07` (run 52158795034), signs new people in at once.
The walk-through (run 52158800004) passed 30 of 30 steps with no logged errors, and now makes a new account
first. It used an emulator with its own test server, not the hosted one. `vitest run apps/mobile/src`: 187 of 187. The published download matches the built file
(SHA-256 `868fc5365b172ab103defbd18a6cd3776efc1cff3eb4855cb0cb38676fb24d81`).

## Nori reads everyday messages correctly (2026-12-29)

About 115 everyday messages were read by Nori and checked by hand. Many were saved wrongly with no
warning: at the wrong hour, without the alarm, with a second time dropped, or income as spending. The
fixes are in the shared reader (`packages/domain/src/smartCapture.ts`, `captureAlarm.ts`,
`captureClock.ts`) and the shared saving code (`packages/sync/src`), so web and Android both get them. Money
received uses the existing `income` kind of the expenses API. No contract or migration changed.

| Check                                                                                     | Result                                                                                                 |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `vitest run packages/domain/src/captureEveryday.test.ts` (new) and the older reader tests | 155 of 155, with the conversation tests                                                                |
| `vitest run packages apps/web`                                                            | 516 of 516                                                                                             |
| `vitest run apps/mobile/src apps/worker`                                                  | 197 of 197                                                                                             |
| `vitest run tests/unit`                                                                   | 232 of 233; the phase 119 test needs screenshots that exist only on the computer where they were taken |
| `tsc --noEmit` in web, mobile, API and worker; `eslint` on changed files                  | clean                                                                                                  |
| `next build` in `apps/web`                                                                | passed                                                                                                 |

Known limits: "every month" is still saved once, "next month" and "end of the week" set no date, and
Bangla typed in English letters is kept as a note.

## Everyday use, tried by hand (2026-12-30)

The production build was used signed in, on this computer, with a local PostgreSQL 17.12 database, all 82
migrations and a made-up account. These problems were found and fixed. No contract or migration changed.

- **Signing in again failed.** After signing out, or after a session ended, the next sign-in was refused with
  "CSRF token mismatch" until the page was reloaded. Clearing a session now issues a new token
  (`apps/web/src/auth/session.ts`), and the browser renews a refused token once (`postAuth.ts`).
- **A sleeping server looked broken.** After 30 seconds people saw "Local organizer unavailable offline". After
  10 seconds the page now says Daynori is waking up, checks every 3 seconds and opens the page by itself.
  A page that keeps failing says so and does not reload in a loop. This works from the second visit on; the
  very first visit has no service worker yet. The cache is now `daynori-static-v14`.
- **The calendar and "what's on tomorrow?" lost items near midnight** for anyone far from UTC, such as 2 AM in
  Dhaka. The API now reads one more day on each side and keeps the exact local days.
- **Expenses** could not be read in dark mode, ran off the side of a phone, and always started in USD. It
  follows the theme, fits 375 px, and starts in the currency used last, or the one for the person's time zone.
- **Expenses on Android** lost what was typed when saving failed, and deleted without asking.
- **Support** ran off the side of a phone. Support and the account window used technical words.
- **New task, routine, expense and budget forms could not be typed in at once.** Focus stayed on the "+" button
  behind them, so typing went nowhere and Enter opened the menu again. They now start in the first field, keep
  Tab inside, and give focus back when closed (`packages/ui-web/src/useModalFocus.ts`).

| Check                                                                               | Result                                                                            |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `vitest run tests/integration` (4 parts)                                            | 996 of 997; the disaster recovery drill needs `pg_dump`, missing here             |
| `vitest run tests/security tests/contract`                                          | 222 of 223; REC-01/02 needs `pg_dump`                                             |
| `vitest run apps/api`                                                               | 58 of 58                                                                          |
| `vitest run packages apps/web`, `apps/mobile/src apps/worker`, `tests/unit`         | 516 of 516, 197 of 197, 232 of 233 (phase 119, as above)                          |
| New calendar test, "keeps every hour of one local day"                              | fails on the old code, passes now                                                 |
| New sign-in test, "leaves a working security token behind"                          | 403 on the old code, passes now                                                   |
| Microsoft Edge, empty profile, server held asleep, then woken                       | message after 10.2 s; the app opened by itself 3.4 s after waking                 |
| Microsoft Edge, page always failing                                                 | says so; 2 page loads in 5 s, no loop                                             |
| Microsoft Edge at 375 px, signed in, 25 pages                                       | Expenses and Support were too wide; both fit now                                  |
| Microsoft Edge at 375 px: add a task, routine, expense, note, journal entry and PDF | each one is saved and still there after a reload                                  |
| `vitest run tests/e2e`                                                              | 98 of 102; see below                                                              |
| `vitest run tests/release`                                                          | 43 of 52; see below                                                               |
| `vitest run tests/performance`                                                      | 43 of 44, run alone; one page took 25.4 ms against a 25 ms limit on this computer |

The e2e and release failures compare files with fingerprints of older release candidates, or need screenshots and
archives that are missing or cut short in this copy of the project. They are not part of the checks on GitHub.

Not checked: the Android changes on a device or emulator (types and unit tests only), and the hosted service.

## Package security updates joined with this branch (2026-12-30)

`fe0cd0d`, `15304c9` and `b7f2dc2` (see the changelog) were merged and tested together with `1520603` in a clean
checkout, with Node 24.21.0 and PostgreSQL 17.12. There were no conflicts.

| Check                                                                                  | Result                                                                          |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm audit:deps`, `pnpm audit:secrets`                                                | passed, no exceptions; 7 moderate advisories remain, below the level that fails |
| `pnpm typecheck`, `pnpm lint`, all builds, Android bundle export                       | passed                                                                          |
| `vitest run tests/integration`, `tests/security tests/contract`, `apps/api`            | 997 of 997, 223 of 223, 58 of 58                                                |
| `vitest run packages apps/web`, `apps/mobile/src apps/worker`, `tests/spikes`          | 516 of 516, 197 of 197, 28 of 28                                                |
| `vitest run tests/performance`, run alone                                              | 37 of 37                                                                        |
| `vitest run tests/unit`, `tests/e2e`, `tests/release`                                  | 247 of 249, 94 of 102, 38 of 48; see below                                      |
| Microsoft Edge, signed in: one of each item, four messages to Nori, 25 pages at 375 px | everything was saved; no page scrolls sideways                                  |

The 20 failures compare old release candidates with archives, screenshots, build numbers and tools that are not in
Git, or expect older document text. The merge changes none of those files.

`pnpm validate:planning` fails, as it did before: the phase 130 files it expects were never committed.

Not checked: a full Android build with these packages, a phone, and the hosted service.

## Not verified

- Migrations `00077` to `00081` on the hosted database. Applying them needs the owner's approval.
- Large files, and uploads from the Android app, on the hosted service.
- A real iPhone, iPad or Android phone, and file picking on Android.

## Open, and why

- **Vault, shared rooms, Google Drive, paid plans, open-ended AI chat** stay closed. Each needs a security review, moderation, a provider approval or a paid account.
- **File checks** on the free service cover type and signature. A virus scanner is needed before people can share files.
- **Email to new people** needs a custom sender in Supabase.
- **Reminders from the server** need a worker. Until then an alarm rings on the device that has it.
- **Play Store and App Store** steps that need the owner's identity or payment are in the checklist.
