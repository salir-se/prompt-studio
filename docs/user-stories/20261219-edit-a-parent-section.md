# US · Edit a parent section

**Status** Implemented

As a prompt author, I want to revise a section containing nested instructions without duplicating them.

## Acceptance examples

- **Given** a parent with a child and an unrelated sibling, **when** I edit the complete parent and
  apply, **then** the child appears once and the sibling stays intact.
- **Given** an unfinished section edit, **when** I cancel it, **then** the original Markdown remains
  unchanged.

**Requirement** [Section editing](../prd/20261219-section-editing.md).

## Related journeys

- [Revise one section](../user-journeys/20261219-revise-one-section.md)

## Verified by

- [src/App.section-edit.test.tsx](../../src/App.section-edit.test.tsx)
- [tests/e2e/ui-contracts.spec.ts](../../tests/e2e/ui-contracts.spec.ts)
