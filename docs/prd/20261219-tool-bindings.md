# PRD · Tool execution bindings

**Status** Implemented

Developers need predictable service responses for a test while keeping real tool calls under explicit
control.

## Scope and success criteria

- Distinguish a project tool definition from a run binding. Default a newly selected binding to a mock
  response.
- Allow an explicit switch to real execution. Record which mode was used so captured results can be
  interpreted.

## Risks and boundaries

A mock can differ from production. Removing a binding must remove the execution grant. Recording a
schema alone cannot authorize a call.

## Delivery

- [Choose a mock or live response](../user-stories/20261219-choose-a-tool-response.md)

## Implementation

- [src/mcp/ToolBindingsEditor.tsx](../../src/mcp/ToolBindingsEditor.tsx)
- [src/mcp/ToolCallHistory.tsx](../../src/mcp/ToolCallHistory.tsx)
