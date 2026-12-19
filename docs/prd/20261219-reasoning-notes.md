# PRD · Reasoning notes

**Status** Implemented

Authors lose the reason for an instruction when it lives only in a conversation. Putting the
explanation into the prompt itself changes the input they are trying to validate.

## Scope and success criteria

- Associate a reason with a selected passage. Save or discard the note with its draft.
- After saving and reopening, the author can recover the same reason at the same passage.
- A note-only edit must leave the Markdown and the normal run’s prompt text unchanged.

Discussion threads and approval workflows are outside this capability.

## Risks and dependencies

A rewrite can invalidate an anchor. Flag detached notes for manual reattachment. A whole-prompt
AI review is an explicit exception to normal runs. The reviewer receives attached notes as criteria.

**Depends on** [Clean prompt Markdown](../adr/20261201-clean-prompt-markdown.md).

**Related** [Reasoning annotations](../prompt-design-principles.md#reasoning-annotations) and
[the review exception](../user-guide.md#explain-a-passage-with-a-reasoning-note).

**Verified by** [Reasoning note browser tests](../../tests/e2e/reasoning.spec.ts).

## Delivery

- [Save a reasoning note](../user-stories/20261219-save-a-reasoning-note.md)

## Implementation

- [src/design/annotations.ts](../../src/design/annotations.ts)
- [src/prompt-repo/workspace-document.ts](../../src/prompt-repo/workspace-document.ts)
