# PRD · Live editor control

**Status** Implemented

Authors supervising a coding agent need the browser and the client to agree on which document changes.

## Scope and success criteria

- Route commands to the connected editor and report completion or failure. A successful edit must appear
  in the open document.
- Expose document identity so the caller can check the target. Preserve unfinished human edits when an
  operation cannot proceed.

## Risks and boundaries

A disconnected editor cannot confirm a write. Report failure if the target is unavailable. A live edit
does not publish a branch.

**Related decision** [Run control commands in the selected editor](../adr/20261220-editor-command-routing.md) (proposed).

## Delivery

- [Watch a connected agent edit](../user-stories/20261219-watch-an-agent-edit.md)

## Implementation

- [server/control-hub.ts](../../server/control-hub.ts)
- [src/control/app-commands.ts](../../src/control/app-commands.ts)
- [src/control/editor-resource.ts](../../src/control/editor-resource.ts)
