# US · Return to the loading plan

**Status** Implemented

As a reviewer, I want to inspect a referenced document and return to the graph I was checking.

## Acceptance examples

- **Given** a document opened from a saved graph, **when** I use browser Back, **then** the graph is
  visible again.
- **Given** a section editor with a private comment draft, **when** I open its link in a new tab,
  **then** the same editor opens without the private comment text.

**Requirement** [Editor navigation and deep links](../prd/20261219-editor-navigation.md).

## Related journeys

- [Plan a conditional review](../user-journeys/20261219-plan-a-conditional-review.md)
- [Revise one section](../user-journeys/20261219-revise-one-section.md)

## Verified by

- [tests/e2e/claude-context.spec.ts](../../tests/e2e/claude-context.spec.ts)
- [tests/e2e/deep-links.spec.ts](../../tests/e2e/deep-links.spec.ts)
