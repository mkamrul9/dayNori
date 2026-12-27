# Host your own Daynori

This page is for people who want Daynori online for themselves or others. To only try it, use the
[five commands in the README](../../README.md#run-it-on-your-computer). You should be comfortable with
a terminal, environment variables and PostgreSQL. If you let other people use a changed copy, the
[licence](../../LICENSE) asks you to offer them its source code.

## What you need

| Part         | What it does                         | Any of these work                                |
| ------------ | ------------------------------------ | ------------------------------------------------ |
| Two services | Run the website and the server       | A host for Node 24 or containers, such as Render |
| Database     | Holds everything                     | PostgreSQL 17, such as Supabase                  |
| Sign-in      | Accounts and passwords               | Supabase Auth                                    |
| Email sender | Delivers sign-up and password emails | Any SMTP service, connected in Supabase          |

**Don't skip the email sender.** Supabase's built-in one
[only writes to your own project team](https://supabase.com/docs/guides/auth/auth-smtp), so nobody else
could confirm a new account.

## Connect the email sender

In Supabase, under **Authentication → Emails**:

1. **SMTP Settings:** turn on custom SMTP and enter your mail service's host, port, user name and
   password. A Gmail account works for a small test: `smtp.gmail.com`, port `465`, the full address as user
   name, and an [app password](https://support.google.com/accounts/answer/185833), never the account's own
   password. Everyone you write to sees that address, so use one made for this. For many people, use a mail
   service with your own domain.
2. **Templates:** paste [confirm-signup.html](../supabase/templates/confirm-signup.html) into "Confirm
   sign up" and [reset-password.html](../supabase/templates/reset-password.html) into "Reset password". Their
   links open `/confirm-email` and `/reset-password` on your website. With Supabase's own texts, nobody can
   choose a new password.
3. Under **URL Configuration**, set **Site URL** to your website's address. The links start with it.

Then make an account with an address outside your team. Supabase starts at 30 emails an hour; change it
under **Rate Limits**.

## Build and start

```bash
corepack enable && pnpm install --frozen-lockfile --prod=false
pnpm --filter "@daynori/web..." build    # website service
pnpm --filter "@daynori/api..." build    # server service
```

- Start the website with `pnpm --filter @daynori/web start --hostname 0.0.0.0`.
- Start the server from the repository root with `pnpm --filter @daynori/api start`. If your database
  uses its own certificate authority, point `NODE_EXTRA_CA_CERTS` at that certificate.
- Set `NODE_VERSION=24.21.0` and copy the names you need from
  [preview.env.example](preview.env.example).
- Prefer containers? The [Dockerfile](Dockerfile) has `web`, `api` and `worker` targets. These images
  have not been tested.

Update the database with `node --import tsx infra/supabase/migrator.ts`, using the database owner's
login in the `PG*` variables. Try every update on a copy
of your database first.

**Change two passwords before going online.** The updates create `daynori_runtime` and
`daynori_billing` with passwords that anyone can read in this repository. Run these as the owner:

```sql
ALTER ROLE daynori_runtime PASSWORD 'a long random password of your own';
ALTER ROLE daynori_billing NOLOGIN;
```

## Files

The apps ask the server what is connected (`GET /v1/public/capabilities`) and say so where something is
not ([ADR 0133](../../docs/decisions/0133-features-on-files-mascot-and-install-link.md)).

**To turn on file uploads,** add two values to the API service and redeploy:

| Name                        | Value                                                                                                                        |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_SERVICE_ROLE_KEY` | The project's secret key, from Supabase → Project Settings → API keys. Server only.                                          |
| `DAYNORI_FILE_CHECKS`       | `basic` checks file type and signature. It is not antivirus. Leave it out and set `CLAMAV_HOST` when a scanner is available. |

The API creates the private `private_assets` bucket itself and refuses a public one.

**Without a storage key,** set `DAYNORI_FILE_STORAGE=database` instead of the service key, after
migration `00082` is applied. Files then live in PostgreSQL: 10 MB each and 200 MB in all
([ADR 0134](../../docs/decisions/0134-database-file-storage-and-reply-after-save.md)).

## Settings in detail

1. Connect the owner's hosting and Supabase accounts. Use a new disposable test
   project and synthetic content. Do not point migration/test commands at a
   production database. Review the role/bootstrap migrations against the actual
   managed database before applying them; existing local defaults are not cloud
   credentials.
2. Apply the immutable migrations, including `00070` (own-consent deletion grant),
   `00071` (restrictive context-free read guards), `00072` (live cursor index),
   `00073` (API-only private assets) and `00074` (separate application worker).
   Create the least-privilege `daynori_runtime` role with an externally managed
   password; API traffic must not use the database administrator.
3. Configure API runtime `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`,
   `PGSSLMODE=verify-full`, `SUPABASE_JWKS_URL`, `SUPABASE_JWT_ISSUER`, and
   `SUPABASE_JWT_AUDIENCE=authenticated`. The API listens on the host's `PORT`
   and exposes `/v1/health` and `/v1/ready`. Health alone does not prove database,
   storage, or authentication readiness.
4. Configure web runtime `DAYNORI_API_URL`, `DAYNORI_WEB_ORIGIN` (exact HTTPS
   origin), `SUPABASE_AUTH_URL`, and `SUPABASE_ANON_KEY`. Add the actual web
   callback origin to Supabase's redirect allowlist. Keep privileged provider
   keys server-side only.
5. Configure the implemented Supabase transport with `SUPABASE_URL` and
   server-only `SUPABASE_SERVICE_ROLE_KEY`. Set an exact HTTPS `DAYNORI_API_ORIGIN`,
   `DAYNORI_WEB_ORIGIN` and a unique `STORAGE_CAPABILITY_SECRET` of at least 32
   characters. Private objects are transferred through signed API URLs; direct
   authenticated Storage access is intentionally denied. Verify bucket privacy,
   reserve/upload/finalize/download, rejection, cancellation, membership changes
   and deletion against the actual project. Local tests exercise the real
   lifecycle and a concurrent upload/cancel race with a controlled transport.
6. Configure `CLAMAV_HOST`/`CLAMAV_PORT` on the private service network, or the
   existing `MALWARE_SCANNER_URL` HTTP transport. Scanner failures keep files
   unverified. Do not expose raw ClamAV TCP to the internet. Capacity and live
   signature-refresh behavior remain unmeasured; see
   [ClamAV memory requirements](https://docs.clamav.net/).
7. Activate the migration's NOLOGIN `daynori_worker` role using a unique secret
   outside Git and configure `WORKER_DB_USER`/`WORKER_DB_PASSWORD`, or a dedicated
   `WORKER_DATABASE_URL`. Never use the API password or database administrator.
   Verify actual storage deletion retries and account cleanup before enabling
   the hosted worker. Future migrations require explicit worker grants.
8. Configure native Android push with server-only `FCM_SERVICE_ACCOUNT_JSON` and
   the matching Android Firebase configuration. Expo transport instead requires
   explicit `EXPO_PUSH_ENABLED=true` and matching Expo build credentials. Web Push
   uses `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`. Provider
   acceptance is not proof of display. Verify on physical Android hardware.
   Mobile dynamic config reads `DAYNORI_GOOGLE_SERVICES_FILE` (an ignored
   Firebase Android client JSON for `com.daynori.app`) and, for Expo transport,
   `DAYNORI_EXPO_PROJECT_ID`. Never use the server service-account JSON as
   Android client config. The GitHub preview workflow can receive the client
   JSON through `DAYNORI_ANDROID_GOOGLE_SERVICES_JSON`. The selected free profile
   disables reminder delivery regardless; it cannot be presented as push-verified.
9. Verify sign-up/sign-in, workspace provisioning, local capture, reconnect,
   conflict recovery, export/deletion, and whichever optional scope is enabled.
   Vault, rooms/chat, Drive, AI and billing remain behind their existing gates.

Every variable is listed in [preview.env.example](preview.env.example). Set `DAYNORI_OPERATOR_NAME` and
`DAYNORI_CONTACT_EMAIL` on the website, so its privacy page names you.

## Build the Android app for your server

The app holds the address of its server, so your copy needs its own build. In a fork, set the repository
variables `DAYNORI_PREVIEW_API_URL` and `DAYNORI_PREVIEW_SUPABASE_URL`, and the secret
`DAYNORI_PREVIEW_SUPABASE_ANON_KEY` (Supabase's public key, never the secret one). Then run the
[Android standalone preview](../../.github/workflows/android-preview.yml) workflow. It makes an APK for
64-bit ARM phones, checks it, and attaches it with its SHA-256. It is signed with a testing key. For the
Play Store, see [the store notes](../../docs/release/play/README.md).

## The public test version

- Website: <https://daynori-web-preview.onrender.com>, and `/get` for installing.
- Server check: <https://daynori-api-preview.onrender.com/v1/ready>
- Android: [download the APK](https://github.com/mkamrul9/dayNori/releases/download/preview-2026-12-28-2/daynori-preview-arm64.apk)
  or open the [release page](https://github.com/mkamrul9/dayNori/releases/tag/preview-2026-12-28-2).

It runs from the `codex/free-core-preview` branch on Render and Supabase free plans in Singapore, with
these limits:

- Both services sleep when unused, so the first visit can take a minute. Requests wait up to 75 seconds.
- There is no background worker, so an alarm rings on the device that set it.
- `DAYNORI_CORE_PREVIEW=true` only keeps the account-deletion wording honest, because sign-in records
  cannot be erased automatically yet.
- No email sender is connected. "Confirm email" is off in Supabase, so anyone can join, with an address
  nobody has checked, and a forgotten password cannot be reset. Turn it back on once a sender works.
- Its database was prepared with `scripts/provision-free-preview-management.ts`
  ([ADR 0064](../../docs/decisions/0064-managed-core-preview-provisioning.md)). The normal migration
  runner refuses that history, so each update there needs its own reviewed step.
