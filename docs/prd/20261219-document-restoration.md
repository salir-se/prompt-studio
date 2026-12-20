# PRD · Document restoration

**Status** Implemented

Maintainers need to reverse a bad edit without losing unrelated documents or destroying the intervening
versions.

## Scope and success criteria

- Offer saved versions and optional automatic checkpoints. Restore the selected document and its
  associated design in a new revision.
- Preserve sibling documents and earlier history. Require the active project and current revision for a
  restore.

## Risks and boundaries

Reject a stale request before writing. A project-wide rollback has a different scope and requires a
separate decision.

## Delivery

- [Restore one document](../user-stories/20261219-restore-one-document.md)

## Implementation

- [server/prompt-repo-routes.ts](../../server/prompt-repo-routes.ts)
- [src/panels/HistoryPanel.tsx](../../src/panels/HistoryPanel.tsx)
