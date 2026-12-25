# ADR 0133: Features on by capability, custom file folders, Nori the mascot, one install link

**Status:** Accepted · **Date:** 2026-12-25 · **Phase:** 133

## Context

The hosted preview hid files, expenses and reminders behind a build-time "core preview" flag and a
banner. The owner asked for every feature to be on and the banner gone, folders they can name and
fill with documents, a mascot that wanders the screen, an easy tutorial, a more modern look, and one
link that works for iPhone, iPad and Android.

## Decisions

1. **The server says what it can do.** `GET /v1/public/capabilities` reports `files`, `expenses` and
   `webPush`. The apps read it instead of a build flag, so connecting storage turns uploads on
   without a new build. It is public and holds no user data.
2. **Storage needs one secret.** Object storage connects when `SUPABASE_SERVICE_ROLE_KEY` is set. The
   address, origin and signing secret are derived when not given. The private bucket is created at
   start, and a public bucket of the same name is refused.
3. **File checks are an operator's explicit choice.** Uploads stay off in production until a scanner
   is configured. `DAYNORI_FILE_CHECKS=basic` accepts type and signature checks only. That is not
   antivirus. It suits people storing their own papers, and must be replaced by a real scanner
   before files can be shared between people.
4. **Browser file bytes use the site's own address.** The web app sends them through its existing
   same-origin proxy with the usual sign-in and CSRF checks, so no cross-origin setting is needed.
   The cost is that files pass through the web service. The limit stays 25 MB.
5. **Deleting a file removes its bytes** right after the record is committed. A failure is logged and
   left for the worker.
6. **Folder colours are names, not hex values.** Eight shared tones hold light and dark pairs, so a
   folder stays readable in both themes. Unknown stored values fall back to a stable tone.
7. **Nori is decoration on top of a labelled button.** The wandering figure is hidden from screen
   readers and the tab order. It stands still with reduced motion, steps aside while someone types or
   a window is open, can be dragged, and can be switched off in Settings.
8. **iPhone and iPad use the web app** from the Home Screen for now. An App Store build needs a Mac
   and a paid Apple account. `/get` shows the right steps for the device that opens it.
9. **Play bundles are built, never submitted,** by a separate workflow that refuses debug signing.

10. **Ownership lookups are indexed.** Migration `00081` covers the links PostgreSQL checks when an
    account or workspace is deleted. The app works without it, only slower.

11. **Pages that hold a person's own things ask for an account first.** One gate in the web shell shows
    a loading shape, a sign-in welcome, or a retry when the server cannot be reached. It never treats
    "could not check" as signed out. It is guidance only; the API still authorizes every request.
12. **One message store for web and Android** lives in the domain package. Successes float by. Problems
    that need action stay on the page as well. When a session ends, the page is kept so that unsaved
    writing is not lost.
13. **Create sends a request to the page that owns the form,** not only a link. A request is answered
    once, by a page that is already open or about to open, and expires after 20 seconds.
14. **All features lists only what a person can open.** Unreleased modules are left out, not shown as
    locked. A test checks that every listed feature has a web page and a place in the Android app.

## Consequences

- Vault, shared rooms, Google Drive, paid plans and open-ended AI chat stay closed. Their safety,
  provider or payment gates are unchanged, and hiding them behind a banner was not the reason.
- The API barrier for the free preview is gone. Authorization on every route is unchanged.
