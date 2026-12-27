<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/daynori-logo-inverse.svg" />
  <img src="assets/brand/daynori-logo.svg" alt="Daynori" width="320" />
</picture>

### Tell it once. It goes to the right place.

Daynori keeps your tasks, calendar, notes, journal, expenses and papers in one calm app.<br />
Type or say what's on your mind, and Nori files it for you.

[**Get the app**](https://daynori-web-preview.onrender.com/get) · [**User guide**](docs/guide/README.md) · [**Run your own**](#run-it-on-your-computer) · [**Contribute**](CONTRIBUTING.md)

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-1D5BD0)](LICENSE)
![Status: testing](https://img.shields.io/badge/status-testing-FFB81C)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/web-today-dark.png" />
  <img src="assets/screenshots/web-today-light.png" alt="The Today page: a greeting, a box to tell Nori anything, shortcuts, and today's tasks and events" width="100%" />
</picture>

</div>

## Meet Nori

<img src="assets/brand/nori/nori-greeting-192.png" alt="Nori, a small round yellow and blue helper, waving" width="96" align="right" />

You don't pick a form or a folder. You just say it:

| You say                                               | Nori does                          |
| ----------------------------------------------------- | ---------------------------------- |
| Tomorrow I have a meeting at 10 am, set alarm 9:30 am | Adds the meeting and rings at 9:30 |
| Buy milk tonight                                      | Adds a task                        |
| Spent 250 taka on lunch                               | Adds an expense                    |
| Walk every day at 7 am                                | Adds a routine                     |
| Note: wifi code is on the fridge                      | Saves a note                       |

Nori sorts your words **on your own device**, with no AI service and no cost, so it works without
internet. Every change has an Undo.

## What's inside

|                                                                                                                        |                                                                                                      |
| :--------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------: |
| <img src="assets/screenshots/web-files.png" alt="Files: colourful folders for Government, Private, Health and more" /> | <img src="assets/screenshots/web-calendar.png" alt="Calendar: today, tomorrow and the days after" /> |
|              **Files.** Your papers in folders you name and colour yourself: Government, Private, Health…              |                     **Calendar.** Meetings, due tasks and routines, day by day.                      |
|          <img src="assets/screenshots/web-plan.png" alt="Plan: a list of tasks with dates and priorities" />           |    <img src="assets/screenshots/web-expenses.png" alt="Expenses: money in and out this month" />     |
|                            **Plan.** Tasks with dates, priorities, routines and reminders.                             |                      **Expenses.** Money in and out, budgets, and a CSV export.                      |

There is also a private **journal**, a **library** for notes, **search** across everything, and
**custom sections** you design yourself. It has a dark theme, works offline, and lets you export or
delete everything you put in.

### On your phone

<p align="center">
  <img src="assets/screenshots/phone-today.png" alt="Today on Android" width="24%" />
  <img src="assets/screenshots/phone-nori.png" alt="Telling Nori about a phone call, with an alarm" width="24%" />
  <img src="assets/screenshots/phone-files.png" alt="Folders on Android" width="24%" />
  <img src="assets/screenshots/phone-today-dark.png" alt="Today in the dark theme" width="24%" />
</p>

## Get it

Open **[daynori-web-preview.onrender.com/get](https://daynori-web-preview.onrender.com/get)** on any
device. It shows the right steps for that device.

- **Android:** download and install the app. It needs Android 7 or newer and a 64-bit ARM phone.
- **iPhone and iPad:** open the page in Safari, tap Share, then **Add to Home Screen**.
- **Computer:** use it in the browser.

> [!IMPORTANT]
> This is a test version, so keep a copy of anything important.
>
> - **New accounts are limited for now.** Sign-up sends a confirmation email, and this test server can
>   only email the project team until an email service is connected. You can
>   [run your own copy](#run-it-on-your-computer) today.
> - The free server sleeps when nobody uses it. The first page can take a minute.
> - Files can be up to 10 MB each. Everyone shares 200 MB. File types are checked, but this is not an
>   antivirus.
> - The Android app is signed with a testing key and is not on the Play Store.

The **[user guide](docs/guide/README.md)** explains every part in simple steps.

## Run it on your computer

You need [Node.js](https://nodejs.org) 24.21 or newer, [pnpm](https://pnpm.io/installation) 9, and
[Docker](https://www.docker.com/products/docker-desktop/) for the database.

```bash
git clone https://github.com/mkamrul9/dayNori.git
cd dayNori
pnpm install
pnpm local:setup
pnpm local:start
```

Then open <http://localhost:3110>. The terminal shows an email and password to sign in with. The
account already holds a made-up day to explore.

Everything stays on your computer. To stop, press Ctrl+C, then run `docker compose stop`. A new test
account is made each time you start.

<details>
<summary><b>Something didn't work?</b></summary>

- **"Docker did not start the database":** open Docker Desktop, wait until it is ready, then run
  `pnpm local:setup` again. It is safe to repeat.
- **"Could not open the database":** another PostgreSQL may already use port 5432. Change both
  `PGPORT` and `DB_PORT` in `.env` to `5433`, then run it again.
- **Port 3110 is busy:** set `DAYNORI_DEV_WEB_PORT` to another number before starting.
- **You already run PostgreSQL and don't want Docker:** put its details in `.env`. The setup uses it
  if it answers.

</details>

To put your own copy online, follow the [hosting guide](infra/deployment/README.md).

## How it is built

| Part            | Made with                                                     | Where                        |
| --------------- | ------------------------------------------------------------- | ---------------------------- |
| Website         | Next.js 15, installable and works offline                     | [`apps/web`](apps/web)       |
| Android app     | Expo 52, React Native 0.76, SQLite on the phone               | [`apps/mobile`](apps/mobile) |
| Server          | Fastify, PostgreSQL 17 with row-level security, Supabase Auth | [`apps/api`](apps/api)       |
| Background jobs | Node worker (optional)                                        | [`apps/worker`](apps/worker) |
| Shared rules    | Strict TypeScript and Zod, used by all of the above           | [`packages`](packages)       |

Changes are saved on the device first, then synced. If two devices change the same thing, you choose
which to keep. Read more in the [system overview](docs/architecture/system-overview.md), the
[design system](docs/design/design-system.md) and the [decision records](docs/decisions/README.md).

## What's not ready

These are planned or still being checked, and are switched off: an encrypted **vault**, **Google
Drive**, **shared rooms**, **paid plans**, and open-ended **AI chat**. Data is encrypted while it
travels, but Daynori is **not** end-to-end encrypted, and a screen lock does not encrypt it.

See the [changelog](CHANGELOG.md) for what changed and the [roadmap](docs/roadmap/README.md) for
what comes next.

## Help and contributing

- **A question, a bug or an idea?** [Open an issue](https://github.com/mkamrul9/dayNori/issues/new/choose).
- **Want to help?** Start with [CONTRIBUTING.md](CONTRIBUTING.md). Fixes, translations and better
  wording are all welcome.
- **Found a security problem?** Please read [SECURITY.md](SECURITY.md) first.

## License

Daynori is open source under the [GNU Affero General Public License v3.0](LICENSE). You may use, study,
change and share it. If you share a changed copy, or let other people use one over the internet, you
must offer them its source code under the same licence.

Copyright © 2026 Md Kamrul Islam
