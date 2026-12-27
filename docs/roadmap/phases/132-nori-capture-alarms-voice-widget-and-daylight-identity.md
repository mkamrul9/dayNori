# Phase 132 — Nori capture alarms voice widget and Daylight identity

Group: V2 visual refresh. Status is tracked in [progress](../progress.json), not inferred from this specification.

> Generated from [the canonical plan](../plan.json). Refine scope there and rebuild plans; record actual results in a separate phase report.

## Prerequisites

- [131 — Daynori Day Path identity and core interface refresh](131-daynori-day-path-identity-and-core-interface-refresh.md)

Read prerequisite reports and linked specifications before editing. A planned dependency is not satisfied by its folder or documentation alone.

## Affected paths

- packages/domain
- packages/sync
- packages/design-tokens
- packages/ui-web
- packages/ui-mobile
- apps/api
- apps/web
- apps/mobile
- assets/brand
- docs
- CHANGELOG.md

Paths identify intended ownership. Phase 01 creates real application/package directories; later phases may refine subdirectories without violating boundaries.

## Implementation steps

1. Let people type or say anything to Nori and file it on the device, with undo and an explicit question for missing amounts.
2. Set real alarms from the same message, keep them correct when items move, and report honestly when a device cannot ring.
3. Add voice input and an Android home-screen widget through a local native module.
4. Simplify Today, Plan, Calendar and Settings, and replace the violet and coral palette and logo with the Daylight identity.

## Acceptance

- The owner's sentence, including its typing slips, files a 10:00 event with a 9:30 alarm that rings at that minute.
- A failed or silenced alarm is never described as set and audible.
- Web and Android share one conversation, one parser and one palette with WCAG AA text contrast.
- Release, provider and device gates that remain open are recorded.

## Verification and evidence

- pnpm vitest run packages apps/web/src apps/mobile
- node --env-file=.env node_modules/vitest/vitest.mjs run tests/integration/phase132-nori-alarms.test.ts tests/integration/phase27-reminders.test.ts
- pnpm typecheck
- node scripts/check-brand-assets.mjs
- node scripts/validate-planning.mjs

Choose real commands from the current workspace, not guessed script names. Record exact commands, results, manual evidence, and untested platform/environment limits. Failed meaningful checks block completion.

## Documentation and handoff

- Write or update the phase report using [the report template](../../templates/phase-report.md).
- Update affected specifications, CHANGELOG.md, and progress.json in the same phase commit.
- Record new design/security decisions as ADRs and link any deferred defects.
- State the next ready phase and stop after this phase unless the owner selected further work.

## Read before implementation

- [docs/design/design-system.md](../../design/design-system.md)
- [docs/architecture/integrations-and-reminders.md](../../architecture/integrations-and-reminders.md)
- [docs/engineering/handoff.md](../../engineering/handoff.md)
- [docs/decisions/0132-nori-capture-alarms-voice-widget-and-daylight-identity.md](../../decisions/0132-nori-capture-alarms-voice-widget-and-daylight-identity.md)
- [docs/phase-reports/phase-132.md](../../phase-reports/phase-132.md)

## Commit target

`feat(nori): file spoken notes, set alarms, and refresh identity`

Use one local commit after review and successful checks. Adapt the subject to the final behavior. External deployments, store approval, and required credentials are separate prerequisites; do not imply completion while they are pending.
