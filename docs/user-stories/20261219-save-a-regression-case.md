# US · Save a regression case

**Status** Implemented

As a test author, I want to capture an input and expected fallback without running the model.

## Acceptance examples

- **Given** a prompt with no model configured, **when** I save a case through the CLI, **then** the
  editor and MCP list the case and its expectation.
- **Given** a suite with two identical case IDs, **when** I submit the suite, **then** validation
  rejects it and the previous cases remain available.

**Requirement** [Regression suite authoring](../prd/20261219-regression-suites.md).

## Related journeys

- [Save a timeout regression](../user-journeys/20261219-save-a-timeout-regression.md)

## Verified by

- [tests/e2e/mcp-evaluations.spec.ts](../../tests/e2e/mcp-evaluations.spec.ts)
- [src/control/evaluation-commands.test.ts](../../src/control/evaluation-commands.test.ts)
