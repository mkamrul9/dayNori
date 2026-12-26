# ADR 0134: File storage inside the database, and replies only after a save is final

**Status:** Accepted · **Date:** 2026-12-26 · **Phase:** 133

## Context

Uploads were ready but off on the hosted preview, because object storage needs a secret key that the
owner preferred not to copy between dashboards. The owner chose storage that needs no new key. The
API already has a database login, and the free database holds 500 MB.

While testing this, a journey test failed now and then: a note just moved to the trash was still
listed. Notes, tasks, routines, reminders, journal, calendar and device routes sent their reply from
inside the transaction. The person was told "saved" before the commit, and also when it failed.

## Decisions

1. **`DAYNORI_FILE_STORAGE=database` keeps file bytes in `app.file_blobs`.** A
   `SUPABASE_SERVICE_ROLE_KEY` still wins when both are set. The apps do not change: links,
   reservations, checks and quotas are the same.
2. **The table has no direct access.** The API's login can only call four functions, after it has
   checked the signed link, the membership and the reservation. This matches a private bucket, where
   the server key reaches every object and the API decides who may.
3. **No new secret.** The link-signing secret is derived one-way from `REAUTH_SIGNING_SECRET`.
4. **Limits protect the rest of the app,** because a full free database refuses every write, not only
   files. Uploads are up to 10 MB, export archives up to 20 MB, and everything together 200 MB. A
   refused upload says that storage is full. Both apps now say 10 MB instead of 25 MB.
5. **Deleting a file erases its bytes in the same transaction,** through a trigger, so nothing waits
   for a worker. Unfinished uploads and expired archives are removed after a day by the next upload.
6. **File storage has its own two connections.** Finishing an upload reads the bytes while a request
   connection is held, so one shared pool could deadlock under load.
7. **A route returns its result and Fastify sends it after the commit.** A test makes the commit fail
   and expects an error, and another refuses any reply sent inside a transaction.

## Consequences

- This suits papers and some photos for a small number of people, not a public launch. Database
  backups also grow with the files. Moving to object storage later needs a copy of the rows into the
  bucket; the paths stay the same.
- `basic` file checks are still not antivirus (ADR 0133).
- Migration `00082` depends only on tables from `00001` and `00020`, so it does not need `00075` to
  `00081` first.
