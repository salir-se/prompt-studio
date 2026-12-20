# PRD · Project resumption

**Status** Implemented

Returning authors need to recover the identity and saved state of a project across visits.

## Scope and success criteria

- List recent projects in visit order and keep older projects accessible outside the five most recent.
- Allow CLI and MCP clients to resume a saved project by ID. Report which project is active after a
  switch.

## Risks and boundaries

Switching must respect private editor drafts. Reopening does not refresh files from the original
checkout.

## Delivery

- [Reopen an existing project](../user-stories/20261219-reopen-a-project.md)

## Implementation

- [src/prompt-repo/recent-projects.ts](../../src/prompt-repo/recent-projects.ts)
- [src/control/workspace-commands.ts](../../src/control/workspace-commands.ts)
