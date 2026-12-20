# US · Inspect an agent’s revision

**Status** Implemented

As a reviewer, I want to compare the original wording with the edit before closing the discussion.

## Acceptance examples

- **Given** an open comment on a specific occurrence, **when** the agent replaces that occurrence,
  **then** the thread records the before and after text and becomes resolved.
- **Given** an unchanged highlighted passage, **when** an agent edits another paragraph, **then** the
  original question stays open without a reply.

**Requirement** [Agent change reports](../prd/20261219-review-change-reports.md).

## Related journeys

- [Request a targeted revision](../user-journeys/20261219-request-a-targeted-revision.md)

## Verified by

- [src/design/agent-reviews.test.ts](../../src/design/agent-reviews.test.ts)
- [tests/e2e/mcp-annotations.spec.ts](../../tests/e2e/mcp-annotations.spec.ts)
