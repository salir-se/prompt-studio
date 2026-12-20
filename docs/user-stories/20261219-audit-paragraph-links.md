# US · Audit paragraph evidence

**Status** Implemented

As a reviewer, I want to locate the exact source behind an apparent coverage gap.

## Acceptance examples

- **Given** a note on a paragraph, **when** I link a saved criterion and a literal that is present,
  **then** the saved block appears covered and points back to its source.
- **Given** the saved link, **when** I reload and request block coverage through CLI and MCP, **then**
  both clients return the same criterion and literal result.

**Requirement** [Paragraph coverage](../prd/20261219-paragraph-coverage.md).

## Related journeys

- [Audit an escalation rule](../user-journeys/20261219-audit-an-escalation-rule.md)

## Verified by

- [tests/e2e/block-coverage.spec.ts](../../tests/e2e/block-coverage.spec.ts)
