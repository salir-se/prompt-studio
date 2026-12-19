# US · Review suggested loading paths

**Status** Implemented

As a maintainer, I want to choose which suggested paths to keep so the plan reflects my intended
workflow.

## Acceptance examples

- **Given** Claude Code files with conditional rules, **when** I request suggestions, **then** I can
  inspect their triggers before saving.
- **Given** a suggestion I do not want, **when** I remove that branch and save, **then** the saved graph
  retains the accepted paths and omits the removed branch.

**Requirement** [Loading plans](../prd/20261219-loading-plans.md).

## Related journeys

- [Plan a conditional review](../user-journeys/20261219-plan-a-conditional-review.md)

## Verified by

- [tests/e2e/claude-context.spec.ts](../../tests/e2e/claude-context.spec.ts)
