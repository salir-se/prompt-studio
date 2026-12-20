# US · Restore one document

**Status** Implemented

As a maintainer, I want to recover the last working prompt and its comments without reverting a
teammate’s work.

## Acceptance examples

- **Given** an earlier checkpoint and a later sibling edit, **when** I restore just the prompt, **then**
  its saved comments return and the other document keeps its changes.
- **Given** a newer project revision, **when** I submit the old restore request, **then** Studio rejects
  the stale write and the later history remains available.

**Requirement** [Document restoration](../prd/20261219-document-restoration.md).

## Related journeys

- [Restore a working prompt](../user-journeys/20261219-restore-a-working-prompt.md)

## Verified by

- [server/prompt-repo.outcome.test.ts](../../server/prompt-repo.outcome.test.ts)
- [tests/e2e/workspace-refresh.spec.ts](../../tests/e2e/workspace-refresh.spec.ts)
