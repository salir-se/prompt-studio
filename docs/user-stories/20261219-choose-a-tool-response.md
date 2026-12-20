# US · Choose a mock or live response

**Status** Implemented

As a developer, I want to simulate a lookup before deciding whether to call the real service.

## Acceptance examples

- **Given** a discovered MCP tool, **when** I add it and run with a mock response, **then** the result
  shows mock mode and the service receives no tool call.
- **Given** the same tool with real execution explicitly selected, **when** the model calls it, **then**
  the service receives the call and the result identifies real execution.

**Requirement** [Tool execution bindings](../prd/20261219-tool-bindings.md).

## Related journeys

- [Simulate a tool timeout](../user-journeys/20261219-simulate-a-tool-timeout.md)

## Verified by

- [tests/e2e/mcp-tools.spec.ts](../../tests/e2e/mcp-tools.spec.ts)
- [src/mcp/ToolBindingsEditor.test.tsx](../../src/mcp/ToolBindingsEditor.test.tsx)
