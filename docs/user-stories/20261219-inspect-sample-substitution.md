# US · Inspect sample substitution

**Status** Implemented

As an author, I want to locate missing variable values before submitting a request.

## Acceptance examples

- **Given** a known variable with a sample, **when** I switch to the sample preview, **then** the value
  appears in the preview and the source keeps the placeholder.
- **Given** an unknown variable, **when** I preview the template, **then** its literal placeholder
  remains visible.

**Requirement** [Final prompt preview](../prd/20261219-final-prompt-preview.md).

## Related journeys

- [Preview a customer message](../user-journeys/20261219-preview-a-customer-message.md)

## Verified by

- [src/panels/FinalPromptPanel.test.tsx](../../src/panels/FinalPromptPanel.test.tsx)
- [tests/e2e/reasoning.spec.ts](../../tests/e2e/reasoning.spec.ts)
