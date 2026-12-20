# US · Compare a draft to a tagged version

**Status** Implemented

As a maintainer, I want to see which cases improve or regress before I adopt a draft.

## Acceptance examples

- **Given** a real tag and a working draft, **when** I compare both on a saved suite, **then** I can
  inspect both outputs for each case and the draft stays intact.
- **Given** an invalid or spoofed tag, **when** a client requests a comparison, **then** Studio rejects
  the comparison before model execution.

**Requirement** [Prompt version comparison](../prd/20261219-version-comparison.md).

## Related journeys

- [Compare a rewrite](../user-journeys/20261219-compare-a-rewrite.md)

## Verified by

- [server/run/evaluation-service.test.ts](../../server/run/evaluation-service.test.ts)
- [tests/e2e/mcp-evaluations.spec.ts](../../tests/e2e/mcp-evaluations.spec.ts)
