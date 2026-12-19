# PRD · Standalone prompt creation

**Status** Implemented

Authors need somewhere to draft a new task before deciding how it fits into an agent session.

## Scope and success criteria

- Create a project document with a unique ID and a nonempty title. Allow its Markdown to be edited and
  saved.
- Leave existing sequences unchanged until an author explicitly includes the document.

## Risks and boundaries

A duplicate ID could redirect work to another prompt. Reject it and preserve the original document.
Creation does not publish to GitHub.

## Delivery

- [Create a standalone prompt](../user-stories/20261219-create-a-standalone-prompt.md)

## Implementation

- [src/control/workspace-commands.ts](../../src/control/workspace-commands.ts)
- [src/prompt-repo/workspace-document.ts](../../src/prompt-repo/workspace-document.ts)
