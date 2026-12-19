# PRD · Private draft recovery

**Status** Implemented

An author returning after a reload needs to recover unsaved work even when another editor has advanced
the saved version.

## Scope and success criteria

- Restore drafts for the same editing session and document. Preserve staged notes and unfinished section
  comments independently of applied work.
- Detect stale drafts and block application over a more recent saved version. Let the author recover the
  text for a manual merge.

## Risks and boundaries

Browser recovery depends on local storage and identity. It provides no cross-device backup or automatic
conflict resolution.

## Delivery

- [Protect a stale writing draft](../user-stories/20261219-protect-a-stale-draft.md)
- [Recover an unfinished section comment](../user-stories/20261219-recover-a-section-comment.md)

## Implementation

- [src/hooks/use-prompt-draft.ts](../../src/hooks/use-prompt-draft.ts)
- [src/hooks/workspace-session.ts](../../src/hooks/workspace-session.ts)
- [src/composing/SectionEditDialog.tsx](../../src/composing/SectionEditDialog.tsx)
