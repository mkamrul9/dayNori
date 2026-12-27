# ADR 0135: Daynori is open source under AGPL-3.0

**Status:** Accepted · **Date:** 2026-12-27 · **Phase:** 133

## Context

The code was public but marked "All Rights Reserved", so nobody could legally use, copy or improve it.
The owner wants it to be open source, usable by anyone, and may still offer it in a store or as a paid
service later.

## Decision

The whole repository is licensed under the GNU Affero General Public License, version 3 only
(`AGPL-3.0-only`). The owner chose it over MIT and over staying closed. Contributions come in under the
same licence, as `CONTRIBUTING.md` says.

## Consequences

- Anyone may use, change and share Daynori, also commercially.
- Whoever shares a changed copy, or lets people use one over a network, must offer its source code.
- Copies already received under this licence keep it, even if a later version changes.
- The owner can still license their own code in other ways. Code from other people may only be used
  under the AGPL unless they agree otherwise. Ask contributors about this before relying on it, for
  example for an App Store build.

## Validation

`LICENSE` holds the unmodified licence text. `package.json` and `README.md` name the same licence.

## Revisit when

A store or a partner needs different terms, or the first outside contribution is large.
