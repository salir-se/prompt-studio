# US · Find the source of a document

**Status** Implemented

As a maintainer, I want to identify the right source when several documents share a title.

## Acceptance examples

- **Given** two documents named Dispatch, **when** I search for a source script associated with the
  skill, **then** the matching skill is identifiable separately from the other document.
- **Given** a selected skill, **when** I switch to Windows path formatting and copy its path, **then**
  the clipboard has Windows separators and the Markdown is unchanged.

**Requirement** [Document discovery](../prd/20261219-document-discovery.md).

## Related journeys

- [Import a local setup](../user-journeys/20261219-import-a-local-setup.md)
- [Reconcile Git and disk changes](../user-journeys/20261219-reconcile-git-and-disk.md)

## Verified by

- [tests/e2e/document-paths.spec.ts](../../tests/e2e/document-paths.spec.ts)
