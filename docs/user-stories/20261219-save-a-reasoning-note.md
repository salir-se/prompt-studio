# US · Save a reasoning note

**Status** Implemented

As a prompt author, I want to save a reason against a passage so the next editor can understand
its purpose without changing what the model receives.

## Acceptance examples

- **Given** a selected passage, **when** I add a note, apply changes and reload the project,
  **then** the same passage is highlighted and its explanation is readable.
- **Given** a plain prompt with no substitutions, **when** I add only a note and inspect the raw
  final prompt, **then** its text exactly matches the original input.

**Related** [Revisit a saved reason](../user-journeys/20261219-revisit-a-saved-reason.md) and
[Reasoning notes](../prd/20261219-reasoning-notes.md).

**Verified by** [Reasoning note browser tests](../../tests/e2e/reasoning.spec.ts).
