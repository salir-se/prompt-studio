# US · Identify a repeated quote

**Status** Implemented

As an agent operator, I want to target the requested occurrence when the same wording appears twice.

## Acceptance examples

- **Given** a document with two identical phrases, **when** I submit an annotation using just the
  phrase, **then** the command requests a position.
- **Given** the exact offset of the second occurrence, **when** I submit the matching quote and offset,
  **then** the note attaches to that occurrence.

**Requirement** [Passage review comments](../prd/20261219-review-comments.md).

## Related journeys

- [Request a targeted revision](../user-journeys/20261219-request-a-targeted-revision.md)

## Verified by

- [tests/e2e/mcp-annotations.spec.ts](../../tests/e2e/mcp-annotations.spec.ts)
- [src/control/annotation-commands.test.ts](../../src/control/annotation-commands.test.ts)
