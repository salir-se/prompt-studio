# US · Undo an applied refresh

**Status** Implemented

As a maintainer, I want to reverse a mistaken source decision without losing subsequent edits.

## Acceptance examples

- **Given** a just-applied refresh, **when** I roll it back with its review token, **then** Studio
  recovers the prior documents and review baseline.
- **Given** another saved revision after the refresh, **when** I attempt the same rollback, **then**
  Studio refuses to replace the newer work.

**Requirement** [Source reconciliation](../prd/20261219-source-refresh.md).

## Related journeys

- [Reconcile Git and disk changes](../user-journeys/20261219-reconcile-git-and-disk.md)

## Verified by

- [server/project-refresh.test.ts](../../server/project-refresh.test.ts)
- [tests/e2e/startup-control.spec.ts](../../tests/e2e/startup-control.spec.ts)
