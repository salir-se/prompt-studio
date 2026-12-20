# US · Choose between Git and disk edits

**Status** Implemented

As a returning author, I want to resolve divergent changes without losing the source versions.

## Acceptance examples

- **Given** an imported file with a commit and a later working-tree edit, **when** I preview a refresh,
  **then** I can distinguish both from the previous baseline and Studio copy.
- **Given** a current review, **when** I choose the committed version and apply, **then** Studio
  receives that text and the uncommitted disk edit survives.

**Requirement** [Source reconciliation](../prd/20261219-source-refresh.md).

## Related journeys

- [Reconcile Git and disk changes](../user-journeys/20261219-reconcile-git-and-disk.md)

## Verified by

- [tests/e2e/startup-control.spec.ts](../../tests/e2e/startup-control.spec.ts)
- [server/project-refresh.test.ts](../../server/project-refresh.test.ts)
