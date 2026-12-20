# US · Run a regression suite

**Status** Implemented

As a tester, I want to check a saved failure against the current prompt with a record of the result.

## Acceptance examples

- **Given** a remote evaluation request without paid-run permission, **when** the client submits it,
  **then** Studio rejects the request before calling the provider.
- **Given** an authorized suite with a provider error, **when** I inspect the captured results, **then**
  the affected case retains the error separately from failed checks.

**Requirement** [Suite execution](../prd/20261219-suite-execution.md).

## Related journeys

- [Save a timeout regression](../user-journeys/20261219-save-a-timeout-regression.md)
- [Compare a rewrite](../user-journeys/20261219-compare-a-rewrite.md)

## Verified by

- [tests/e2e/mcp-evaluations.spec.ts](../../tests/e2e/mcp-evaluations.spec.ts)
- [server/run/evaluation-service.test.ts](../../server/run/evaluation-service.test.ts)
