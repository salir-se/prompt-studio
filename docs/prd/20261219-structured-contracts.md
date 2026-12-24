# PRD · Structured prompt contracts

**Status** Implemented

Integration authors need a shared definition of the data a prompt accepts and returns.

## Scope and success criteria

- Support design at the document and section scopes. Reject invalid design changes before persistence.
- Edit input and output schemas as nested fields or JSON. Preserve unrelated keywords and examples
  and show which examples fail as the author changes constraints.
- Show nested objects, array items and local references on a canvas with the same field editor.
  Keep navigation and card placement separate from saved and exported data.
- Preview a standalone schema or infer one locally from one or more JSON samples. Require explicit
  application to the selected draft and separate consent to replace examples. Export the schema alone.
- Validate a supplied JSON sample against the selected contract. Explain why a sample fails and
  distinguish an absent JSON contract from a passing check.

## Risks and boundaries

Checking a sample establishes conformance for that example only. A model can still produce an invalid
reply during a run.

The diagram limits rendering to 500 cards, 1,500 rows and 64 levels. Mark partial diagrams and keep
the original JSON available. Inspect shared definitions and composition branches without expanding cycles.

## Delivery

- [Edit a structured contract](../user-stories/20261224-edit-a-structured-contract.md)
- [Validate an output example](../user-stories/20261219-validate-an-output-example.md)

## Implementation

- [src/panels/PromptDesignPanel.tsx](../../src/panels/PromptDesignPanel.tsx)
- [src/schema-editor/JsonSchemaEditor.tsx](../../src/schema-editor/JsonSchemaEditor.tsx)
- [Schema inference](../../src/schema-editor/infer-schema.ts)
- [Import and inference preview](../../src/schema-editor/SchemaTransfer.tsx)
- [Visual schema canvas](../../src/schema-editor/SchemaCanvas.tsx)
- [Schema layout and local references](../../src/schema-editor/schema-canvas-layout.ts)
- [src/control/design-commands.ts](../../src/control/design-commands.ts)
