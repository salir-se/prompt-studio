# US · Check a model connection

**Status** Implemented

As a developer, I want to diagnose the selected provider before running a project prompt.

## Acceptance examples

- **Given** a saved working connection, **when** I reopen settings and test it, **then** the provider
  authenticates and the stored key stays masked.
- **Given** an invalid replacement key, **when** I test it without saving, **then** the test reports
  failure and I can return to the saved connection.

**Requirement** [Model connection testing](../prd/20261219-provider-connection.md).

## Related journeys

- [Simulate a tool timeout](../user-journeys/20261219-simulate-a-tool-timeout.md)

## Verified by

- [tests/e2e/provider-connection.spec.ts](../../tests/e2e/provider-connection.spec.ts)
