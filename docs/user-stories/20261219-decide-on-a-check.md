# US · Decide on an agent’s proposed check

**Status** Implemented

As a reviewer, I want to approve the rule that will govern future edits.

## Acceptance examples

- **Given** a proposed criterion, **when** I edit and accept it, **then** the saved criterion contains
  the approved wording.
- **Given** another proposal, **when** I reject it, **then** the client can see the decision and the
  rejected rule is absent from saved checks.

**Requirement** [Review of proposed checks](../prd/20261219-verification-proposals.md).

## Related journeys

- [Audit an escalation rule](../user-journeys/20261219-audit-an-escalation-rule.md)

## Verified by

- [tests/e2e/mcp-verification.spec.ts](../../tests/e2e/mcp-verification.spec.ts)
