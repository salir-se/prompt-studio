# PRD · Import a Claude Code setup

**Status** Implemented

Developers need a working copy of the instructions they just inspected without moving files in the
checkout.

## Scope and success criteria

- Import the ordered startup documents and eligible on-demand files as separate prompts or skills with
  original source paths.
- Preserve the startup order and record conditional branches. Exclude local-only instructions, including
  `CLAUDE.local.md`.
- Create a distinct project and keep the original available. Importing must leave the source checkout
  untouched.

## Risks and boundaries

Recompute the launch plan before copying. A changed file list or empty selection requires a new preview.
The import does not capture host configuration.

**Depends on** [Claude Code startup preview](20261219-claude-code-startup-preview.md).

**Related decision** [Import into a separate project](../adr/20261220-startup-copies.md) (proposed).

## Delivery

- [Import a reviewed plan](../user-stories/20261219-import-a-reviewed-plan.md)

## Implementation

- [server/import-startup.ts](../../server/import-startup.ts)
- [src/prompt-repo/claude-startup.ts](../../src/prompt-repo/claude-startup.ts)
