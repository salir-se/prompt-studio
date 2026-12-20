# US · Record a delegated file effect

**Status** Implemented

As a maintainer, I want to trace a single skill across contexts so I know which agent should receive its
body.

## Acceptance examples

- **Given** a skill discovered on startup, **when** I record its description and later invocation,
  **then** both effects stay distinguishable for the same path.
- **Given** a reviewer preload, **when** I save a full-text effect for that agent, **then** the effect
  identifies the reviewer without creating another editable document.

**Requirement** [File effects in context](../prd/20261219-context-effects.md).

## Related journeys

- [Trace a delegated review](../user-journeys/20261219-trace-a-delegated-review.md)

## Verified by

- [tests/e2e/context-effects.spec.ts](../../tests/e2e/context-effects.spec.ts)
- [src/prompt-repo/context-graph.test.ts](../../src/prompt-repo/context-graph.test.ts)
