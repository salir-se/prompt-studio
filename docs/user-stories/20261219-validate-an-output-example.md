# US · Validate an output example

**Status** Implemented

As a developer, I want to test acceptable and unacceptable replies before relying on a structured
response.

## Acceptance examples

- **Given** a valid order ID and an allowed status, **when** I verify the sample reply, **then** it
  passes and the result identifies the output contract.
- **Given** a contract allowing shipped, pending or unknown, **when** I verify a reply with status
  `lost`, **then** validation identifies the invalid status.
- **Given** a scope without a JSON contract, **when** I request sample validation, **then** Studio
  reports the missing contract instead of guessing one.

**Requirement** [Structured prompt contracts](../prd/20261219-structured-contracts.md).

## Related journeys

- [Verify a tracking contract](../user-journeys/20261219-verify-a-tracking-contract.md)
- [Question a tracking rule](../user-journeys/20261219-question-a-tracking-rule.md)
- [Request a targeted revision](../user-journeys/20261219-request-a-targeted-revision.md)

## Verified by

- [src/control/design-commands.test.ts](../../src/control/design-commands.test.ts)
- [tests/e2e/mcp-design.spec.ts](../../tests/e2e/mcp-design.spec.ts)
