# US · Reopen an existing project

**Status** Implemented

As a returning author, I want to resume the project I previously imported so I can extend the same plan.

## Acceptance examples

- **Given** an imported project and its source project, **when** I switch away and resume the import by
  ID, **then** I return to the original imported project and its saved graph.
- **Given** unapplied text in that project, **when** an agent requests a switch, **then** the command
  fails and my draft stays visible.

**Requirement** [Project resumption](../prd/20261219-project-resumption.md).

## Related journeys

- [Extend a saved project](../user-journeys/20261219-extend-a-saved-project.md)

## Verified by

- [tests/e2e/workspace-refresh.spec.ts](../../tests/e2e/workspace-refresh.spec.ts)
- [tests/e2e/startup-control.spec.ts](../../tests/e2e/startup-control.spec.ts)
