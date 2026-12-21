# PRD · Import a Claude Code setup

**Status** Implemented

Developers need a working copy of the instructions they just inspected without moving files in the
checkout.

## Scope and success criteria

- Import the ordered startup documents and eligible on-demand files as separate prompts or skills with
  original source paths.
- Follow eligible explicit `@path` imports at startup and when applying edits. Resolve ordinary links
  from the original document location and allow read-only inspection before copying a file.
- Preserve the startup order and record conditional branches. Exclude local-only instructions, including
  `CLAUDE.local.md`.
- **Import as project** creates a distinct project and keeps the original available. **Add existing**
  copies one reviewed instruction into the open project without replacing its loading sequence.
  Both actions leave the source checkout untouched.
- Let readers follow local Markdown links and return to their draft using browser history.
  A copied link should reopen the file and linked heading without importing the file.
- Distinguish the local source root from the launch folder. Respect the same local access checks
  as **Files on disk**. Keep the root out of exported projects and copied error reports.
- Keep the preview open on failure. Explain a rejected browser address and offer a copyable
  report with the failed operation and recovery steps. Allow manual copying if clipboard access fails.

## Risks and boundaries

Recompute the launch plan before copying. A changed file list or empty selection requires a new preview.
The import does not capture host configuration.

**Depends on** [Claude Code startup preview](20261219-claude-code-startup-preview.md).

**Related decision** [Import into a separate project](../adr/20261220-startup-copies.md) (proposed).

## Delivery

- [Import a reviewed plan](../user-stories/20261219-import-a-reviewed-plan.md)

## Implementation

- [server/import-startup.ts](../../server/import-startup.ts)
- [server/source-references.ts](../../server/source-references.ts)
- [server/import-dependencies.ts](../../server/import-dependencies.ts)
- [src/prompt-repo/claude-startup.ts](../../src/prompt-repo/claude-startup.ts)
- [Startup file picker](../../src/adoption/StartupFilePicker.tsx)
- [Markdown reader](../../src/references/ProjectMarkdownLinks.tsx)
