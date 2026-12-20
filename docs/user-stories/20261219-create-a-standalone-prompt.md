# US · Create a standalone prompt

**Status** Implemented

As a prompt author, I want to write a new task without adding it to every session.

## Acceptance examples

- **Given** a saved sequence, **when** I create and edit a prompt called `review`, **then** the new text
  is readable and the saved sequence is unchanged.
- **Given** a prompt with that ID, **when** I request another prompt with the same ID, **then** creation
  fails and the first prompt remains available.

**Requirement** [Standalone prompt creation](../prd/20261219-prompt-creation.md).

## Related journeys

- [Extend a saved project](../user-journeys/20261219-extend-a-saved-project.md)
- [Draft a triage prompt](../user-journeys/20261219-draft-a-triage-prompt.md)

## Verified by

- [tests/e2e/startup-control.spec.ts](../../tests/e2e/startup-control.spec.ts)
- [src/release/new-project.outcome.test.ts](../../src/release/new-project.outcome.test.ts)
