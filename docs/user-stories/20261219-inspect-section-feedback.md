# US · Inspect section feedback

**Status** Implemented

As an author, I want to review a section’s rationale and pending requests before revising it.

## Acceptance examples

- **Given** two annotations saved out of reading order, **when** I inspect their section, **then** the
  earlier passage is shown first without rewriting the saved order.
- **Given** a nested section with a note and an open comment, **when** I check its review count,
  **then** only the attached open comment contributes and the parent does not count it twice.

**Requirement** [Section feedback previews](../prd/20261219-section-feedback.md).

## Related journeys

- [Revisit a saved reason](../user-journeys/20261219-revisit-a-saved-reason.md)
- [Revise one section](../user-journeys/20261219-revise-one-section.md)
- [Request a targeted revision](../user-journeys/20261219-request-a-targeted-revision.md)

## Verified by

- [src/design/annotations.test.ts](../../src/design/annotations.test.ts)
- [tests/e2e/mcp-annotations.spec.ts](../../tests/e2e/mcp-annotations.spec.ts)
