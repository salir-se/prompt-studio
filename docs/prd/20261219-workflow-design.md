# PRD · Workflow design

**Status** Implemented

Designers need to explain which actions and fallback paths a prompt should follow before testing
behavior.

## Scope and success criteria

- Store a workflow on the selected prompt or section alongside its contracts. Make pattern selection an
  explicit edit.
- Allow inspection of a proposed pattern before replacing the workflow. Preserve unrelated design
  fields.

## Risks and boundaries

A diagram describes intended behavior. Saving or previewing it does not execute tools or establish that
a model follows every branch.

## Delivery

- [Apply a workflow pattern](../user-stories/20261219-apply-a-workflow-pattern.md)

## Implementation

- [src/design/WorkflowPatternPicker.tsx](../../src/design/WorkflowPatternPicker.tsx)
- [src/control/design-commands.ts](../../src/control/design-commands.ts)
