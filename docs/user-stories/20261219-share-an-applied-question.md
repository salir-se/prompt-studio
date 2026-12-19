# US · Share an applied section question

**Status** Implemented

As a reviewer, I want to send the agent a question about a passage only when the question is ready.

## Acceptance examples

- **Given** a comment still in the section editor, **when** the agent reads pending feedback, **then**
  it cannot see the unapplied draft.
- **Given** the applied comment, **when** the agent checks pending reviews, **then** the quote, question
  and section are identifiable until resolution.

**Requirement** [Passage review comments](../prd/20261219-review-comments.md).

## Related journeys

- [Question a tracking rule](../user-journeys/20261219-question-a-tracking-rule.md)
- [Request a targeted revision](../user-journeys/20261219-request-a-targeted-revision.md)

## Verified by

- [tests/e2e/mcp-annotations.spec.ts](../../tests/e2e/mcp-annotations.spec.ts)
