# Phase 133 — Features on, custom file folders, wandering Nori, and one install link

Group: V2 visual refresh. Status is tracked in [progress](../progress.json), not inferred from this specification.

> Generated from [the canonical plan](../plan.json). Refine scope there and rebuild plans; record actual results in a separate phase report.

## Prerequisites

- [132 — Nori capture alarms voice widget and Daylight identity](132-nori-capture-alarms-voice-widget-and-daylight-identity.md)

Read prerequisite reports and linked specifications before editing. A planned dependency is not satisfied by its folder or documentation alone.

## Affected paths

- packages/domain
- packages/contracts
- packages/design-tokens
- packages/ui-web
- packages/ui-mobile
- packages/api-client
- apps/api
- apps/web
- apps/mobile
- .github/workflows
- docs
- infra/deployment
- CHANGELOG.md

Paths identify intended ownership. Phase 01 creates real application/package directories; later phases may refine subdirectories without violating boundaries.

## Implementation steps

1. Replace the core-preview flag and banner with capabilities reported by the server.
2. Add custom folders with names, colours, icons and starter sets, and upload files straight into them on web and Android.
3. Make Nori a mascot that wanders the screen, and teach the app in a one-minute guide.
4. Refresh the look and motion of navigation, Today, Settings and shared controls.
5. Offer one address that installs Daynori on Android, iPhone and iPad, and prepare the Play Store bundle and listing.

## Acceptance

- No testing banner remains, and a feature that is not connected says so where it is used.
- A person can create, rename, recolour and remove a folder, and removing it keeps its files.
- The mascot never blocks a control for long, can be dragged or switched off, and stands still with reduced motion.
- Nothing is submitted to a store, and steps that need the owner are listed.

## Verification and evidence

- pnpm vitest run tests/unit packages apps
- pnpm typecheck
- pnpm --filter @daynori/web build
- node scripts/validate-planning.mjs

Choose real commands from the current workspace, not guessed script names. Record exact commands, results, manual evidence, and untested platform/environment limits. Failed meaningful checks block completion.

## Documentation and handoff

- Write or update the phase report using [the report template](../../templates/phase-report.md).
- Update affected specifications, CHANGELOG.md, and progress.json in the same phase commit.
- Record new design/security decisions as ADRs and link any deferred defects.
- State the next ready phase and stop after this phase unless the owner selected further work.

## Read before implementation

- [docs/design/design-system.md](../../design/design-system.md)
- [docs/engineering/handoff.md](../../engineering/handoff.md)
- [docs/release/play/README.md](../../release/play/README.md)
- [docs/decisions/0133-features-on-files-mascot-and-install-link.md](../../decisions/0133-features-on-files-mascot-and-install-link.md)
- [docs/phase-reports/phase-133.md](../../phase-reports/phase-133.md)

## Commit target

`feat(app): turn features on, add file folders, and bring Nori to life`

Use one local commit after review and successful checks. Adapt the subject to the final behavior. External deployments, store approval, and required credentials are separate prerequisites; do not imply completion while they are pending.
