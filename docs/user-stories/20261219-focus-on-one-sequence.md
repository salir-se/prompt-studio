# US · Focus on one sequence

**Status** Implemented

As a designer, I want to inspect a single loading path without losing my place in the wider plan.

## Acceptance examples

- **Given** several sequences in overview, **when** I focus on the review sequence, **then** only that
  sequence appears and I can inspect the incoming triggers.
- **Given** a skill opened from a focused path, **when** I use browser Back, **then** the same sequence
  and its relationships are visible again.

**Requirement** [Loading plans](../prd/20261219-loading-plans.md).

## Related journeys

- [Trace a delegated review](../user-journeys/20261219-trace-a-delegated-review.md)
- [Plan a conditional review](../user-journeys/20261219-plan-a-conditional-review.md)

## Verified by

- [tests/e2e/document-groups.spec.ts](../../tests/e2e/document-groups.spec.ts)
