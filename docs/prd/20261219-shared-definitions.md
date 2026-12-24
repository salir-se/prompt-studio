# PRD · Project definitions

**Status** Implemented

Authors sharing dependencies across prompts need to prevent imports from silently replacing local
definitions.

## Scope and success criteria

- Preview imports and distinguish new names from existing ones. Allow the author to keep existing values
  or deliberately replace them.
- Keep failed edits recoverable. Ask before deleting a referenced definition or discarding a draft.
- Edit, infer, import and export the input schema of a local tool, including a copy of an MCP definition.
  Share the contract canvas and field inspector. Keep linked schemas read-only and allow downloads
  from the discovered definition.

## Risks and boundaries

A declared tool describes a capability. A run still needs a binding to invoke it. Project definitions
can affect multiple prompts.

## Delivery

- [Resolve definition conflicts](../user-stories/20261219-resolve-definition-conflicts.md)

## Implementation

- [src/prompt-repo/ProjectDefinitionsPanel.tsx](../../src/prompt-repo/ProjectDefinitionsPanel.tsx)
- [src/prompt-repo/project-definitions.ts](../../src/prompt-repo/project-definitions.ts)
- [Shared schema editor](../../src/schema-editor/JsonSchemaEditor.tsx)
- [Discovered tool schema](../../src/mcp/ToolInputSchema.tsx)
