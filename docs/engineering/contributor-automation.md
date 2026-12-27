# Contributor automation and CI enforcement

This document describes the automated checks, security scanning, branch protection policies, and deployment environment protections established in Phase 02.

## Continuous integration workflows

All contributions to the `main` branch are verified via GitHub Actions workflows defined in `.github/workflows/`:

### 1. Checks (`ci.yml`)

Runs on every `push` and `pull_request` targeting `main`, with read-only access (`contents: read`), Node.js
from `.nvmrc` and `pnpm@9.15.5`. Its jobs run side by side:

- **Set up and start, as in the README** runs `pnpm install`, `pnpm local:setup` and `pnpm local:start` on a
  clean computer, then opens the first page. If these steps break, so has the README.
- **Style and types** checks documentation links, formatting of the files that changed, ESLint, strict
  TypeScript, and the website build. Hundreds of older files predate the formatting rule. Checking them all
  used to fail first and hide every later result.
- **Tests** runs the app, shared-rule, database, security and contract tests against a fresh PostgreSQL 17.

Not run there: `tests/e2e`, `tests/release`, `tests/spikes` and `tests/performance`. Many of
these check evidence from one past phase or need a certain computer. Run the ones near your change locally.

### 2. Security and Vulnerability Audit (`security.yml`)

Runs on every `push`, `pull_request`, and weekly via cron schedule (`0 6 * * 1`).

- **Secret Scanning (`pnpm audit:secrets`)**: Powered by `scripts/scan-secrets.mjs`. Scans the entire codebase for high-entropy tokens, AWS keys, GitHub PATs, private keys, Slack tokens, and Stripe secrets.
- **Dependency Audit (`pnpm audit:deps`)**: Powered by `scripts/audit-dependencies.mjs`. Runs `pnpm audit` at high/critical audit level against the registry.
- **Explicit Exception Process**: Vulnerabilities in build-time tooling or transitive packages that cannot be immediately upgraded must be explicitly recorded in `.security-exceptions.json` with a justification, severity, and approval date. Silent bypasses and unchecked flags are strictly prohibited.

## Branch protection rules for `main`

When the GitHub remote repository is configured, the repository administrator must enforce the following branch protection rules for `main`:

1. **Require pull request before merging**:
   - Require approvals: Minimum of 1 approved review.
   - Dismiss stale pull request approvals when new commits are pushed.
   - Require review from Code Owners (if configured).
2. **Require status checks to pass before merging**:
   - Require branches to be up to date before merging (`strict` check).
   - Required status checks:
     - `Set up and start, as in the README`, `Style and types` and each `Tests` job (`ci.yml`)
     - `Secret Scanning and Dependency Audit` (`security / audit`)
3. **Require linear history**:
   - Merge commits disabled; squash merging or rebase merging required.
4. **Enforce protections for administrators**:
   - "Do not allow bypassing the above settings" must be checked.
5. **Restrict force pushes and branch deletions**:
   - Force pushes are permanently disallowed.
   - Branch deletion is permanently disallowed.

## Protected deployment environments

Continuous delivery and deployment pipelines are decoupled from pull request validation. Contributor checks require no billable provider accounts or production credentials.

When deployment workflows are introduced in later phases:

1. **Environments**:
   - `staging`: Dedicated integration environment.
   - `production`: End-user live environment.
2. **Environment Protection Rules**:
   - **Required Reviewers**: Deployments to `production` require manual sign-off by designated repository maintainers.
   - **Deployment Branch Restriction**: Only commits from the protected `main` branch can deploy to `production`.
   - **Environment Secrets**: Secrets and credentials (e.g. database credentials, object store credentials) must be scoped exclusively to their respective environments, never stored as repository-wide secrets.
