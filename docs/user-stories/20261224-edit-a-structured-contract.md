# US · Edit a structured contract

**Status** Implemented

As a prompt author, I want to edit input and output fields and see the effect on my examples before saving.

## Acceptance examples

- **Given** a prompt or section with both JSON contracts, **when** I change a field constraint,
  **then** the affected examples show their results and the other contract stays unchanged.
- **Given** a nested array of objects, **when** I rename a required property,
  **then** the required list follows the new name and unrelated schema rules remain intact.
- **Given** an invalid JSON draft, **when** I edit the opposite contract and try to save,
  **then** the unfinished text stays visible and saving remains blocked until I repair it.
- **Given** two samples with a key present in both and null in one, **when** I infer a schema,
  **then** the key is required and nullable. The samples become examples only if I choose to keep them.
- **Given** a standalone schema file, **when** I preview and cancel an import,
  **then** exporting still returns my previous schema with its custom keywords.
- **Given** a nested contract, **when** I edit a row on the expanded canvas and press Escape,
  **then** the inline draft and its example results reflect the edit. The saved schema contains no layout data.
- **Given** a shared definition that references its parent, **when** I follow the dashed links,
  **then** I can inspect both ends without duplicating or rewriting either definition.

**Requirement** [Structured prompt contracts](../prd/20261219-structured-contracts.md).

**Journey** [Verify a tracking contract](../user-journeys/20261219-verify-a-tracking-contract.md).

## Verified by

- [Design panel](../../src/panels/PromptDesignPanel.test.tsx)
- [Nested field operations](../../src/schema-editor/schema-operations.test.ts)
- [Inference rules](../../src/schema-editor/infer-schema.test.ts)
- [Preview and draft recovery](../../src/panels/SchemaTransfer.test.tsx)
- [Canvas editing and navigation](../../src/schema-editor/SchemaCanvas.test.tsx)
- [Card layout and recursive references](../../src/schema-editor/schema-canvas-layout.test.ts)
- [Order status browser journey](../../tests/e2e/mcp-design.spec.ts)
