# US · Follow project order

**Status** Implemented

As an author, I want to use the same document order as the agent working with me.

## Acceptance examples

- **Given** a group mixing prompts and skills, **when** I compare Explorer with the CLI document list,
  **then** both follow the project’s declared order.
- **Given** a group with a missing ID and a real ungrouped prompt, **when** I reopen the project,
  **then** the missing item creates no phantom document and the ungrouped prompt is still listed.

**Requirement** [Document discovery](../prd/20261219-document-discovery.md).

## Related journeys

- [Extend a saved project](../user-journeys/20261219-extend-a-saved-project.md)
- [Supervise an agent edit](../user-journeys/20261219-supervise-an-agent-edit.md)

## Verified by

- [tests/e2e/document-groups.spec.ts](../../tests/e2e/document-groups.spec.ts)
