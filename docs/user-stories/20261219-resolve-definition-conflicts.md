# US · Resolve definition conflicts

**Status** Implemented

As an author, I want to reuse an imported collection while keeping deliberate local choices.

## Acceptance examples

- **Given** an import with one new name and one collision, **when** I choose to keep existing
  definitions, **then** the local value survives and the new name is added.
- **Given** an edited definition, **when** saving fails, **then** my pending changes are available for
  correction or retry.
- **Given** a discovered MCP tool, **when** I use its definition and edit the input schema,
  **then** saving creates a local copy and leaves the server definition unchanged.
- **Given** a linked tool, **when** I export its input schema, **then** I receive the discovered
  schema and keep the link without invoking the tool.

**Requirement** [Project definitions](../prd/20261219-shared-definitions.md).

## Related journeys

- [Preview a customer message](../user-journeys/20261219-preview-a-customer-message.md)
- [Simulate a tool timeout](../user-journeys/20261219-simulate-a-tool-timeout.md)

## Verified by

- [src/prompt-repo/ProjectDefinitionsPanel.test.tsx](../../src/prompt-repo/ProjectDefinitionsPanel.test.tsx)
- [MCP import and schema export](../../tests/e2e/mcp-tools.spec.ts)
