# US · Append a step to one sequence

**Status** Implemented

As a designer, I want to place a standalone document in one selected sequence so other paths stay
intact.

## Acceptance examples

- **Given** an editable sequence with a conditional skill, **when** I append an unused review prompt,
  **then** it follows the current steps and the skill keeps its branch.
- **Given** a project revision that changed since I read the graph, **when** I append using the old
  revision, **then** the operation stops until I read the current graph.

**Requirement** [Loading plans](../prd/20261219-loading-plans.md).

## Related journeys

- [Extend a saved project](../user-journeys/20261219-extend-a-saved-project.md)
- [Plan a conditional review](../user-journeys/20261219-plan-a-conditional-review.md)

## Verified by

- [tests/e2e/startup-control.spec.ts](../../tests/e2e/startup-control.spec.ts)
- [src/prompt-repo/context-graph.test.ts](../../src/prompt-repo/context-graph.test.ts)
