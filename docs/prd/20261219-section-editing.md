# PRD · Section editing

**Status** Implemented

Authors need to make narrow changes in long documents while preserving surrounding Markdown.

## Scope and success criteria

- Address a section by its stable graph identity. Distinguish the section’s own body from a parent edit
  that includes child headings.
- Show a connected agent’s section edit in the graph and retain its message in the document history.
- Apply a complete parent edit once. Preserve surrounding wrappers, siblings and the ability to undo.

## Risks and boundaries

Duplicate child text or a partial overwrite can change meaning. Reject an unknown section and leave a
cancelled edit unapplied.

## Delivery

- [Edit a parent section](../user-stories/20261219-edit-a-parent-section.md)
- [Read a section in isolation](../user-stories/20261219-read-a-section-in-isolation.md)
- [Delegate a section edit](../user-stories/20261219-delegate-a-section-edit.md)

## Implementation

- [src/hooks/section-edit.ts](../../src/hooks/section-edit.ts)
- [src/control/section-commands.ts](../../src/control/section-commands.ts)
