# US · Apply a workflow pattern

**Status** Implemented

As a designer, I want to preview a decision pattern before replacing my current workflow.

## Acceptance examples

- **Given** an existing draft workflow, **when** I cancel a pattern preview, **then** the draft stays
  intact.
- **Given** a chosen pattern, **when** I explicitly apply it to a section, **then** only that workflow
  changes and the existing contract remains available.

**Requirement** [Workflow design](../prd/20261219-workflow-design.md).

## Related journeys

- [Walk an order lookup](../user-journeys/20261219-walk-an-order-lookup.md)

## Verified by

- [src/design/WorkflowPatternPicker.test.tsx](../../src/design/WorkflowPatternPicker.test.tsx)
- [src/control/design-commands.test.ts](../../src/control/design-commands.test.ts)
- [tests/e2e/mcp-design.spec.ts](../../tests/e2e/mcp-design.spec.ts)
