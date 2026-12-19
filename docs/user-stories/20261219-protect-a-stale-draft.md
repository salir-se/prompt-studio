# US · Protect a stale writing draft

**Status** Implemented

As an author, I want to recover pending text while respecting a newer revision.

## Acceptance examples

- **Given** an unapplied writing draft, **when** I reload the same editor, **then** the draft is
  available again.
- **Given** another tab has saved a different version, **when** I return to my stale draft, **then** the
  text remains visible and I cannot apply it over the newer version.

**Requirement** [Private draft recovery](../prd/20261219-draft-recovery.md).

## Related journeys

- [Resume an interrupted draft](../user-journeys/20261219-resume-an-interrupted-draft.md)

## Verified by

- [tests/e2e/workspace-refresh.spec.ts](../../tests/e2e/workspace-refresh.spec.ts)
- [src/hooks/use-prompt-draft.test.ts](../../src/hooks/use-prompt-draft.test.ts)
