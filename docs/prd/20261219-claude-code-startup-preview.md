# PRD · Claude Code startup preview

**Status** Implemented

Developers working in nested projects cannot infer startup order from a directory listing alone.
The preview must explain expected project context for a selected launch folder.

## Scope and success criteria

- Detect instructions in a local checkout even when it has no Studio project or `prompts/` directory.
- Show full startup instructions in order, with imports following their source. Distinguish
  discovered descriptions from instructions that wait for an invocation, delegation or path match.
- Changing folders must recalculate the visible set. A nested launch includes the applicable ancestor
  instructions and excludes agents from unrelated sibling folders.

Creating editable copies and designing a saved sequence are separate operations.
Previewing must leave source files and the saved graph unchanged.

## Risks and dependencies

The preview depends on the files visible in the selected checkout. Host settings and runtime
events can change a real session. Label the result as an estimate and mark local-only instructions.

**Related** [Startup guide](../user-guide.md#preview-claude-code-startup).

**Verified by** [Startup discovery tests](../../server/claude-startup.test.ts) and
[the launch folder browser test](../../tests/e2e/claude-startup.spec.ts).

## Delivery

- [Preview startup instructions](../user-stories/20261219-preview-startup-instructions.md)

## Implementation

- [server/claude-startup.ts](../../server/claude-startup.ts)
- [src/components/ClaudeStartup.tsx](../../src/components/ClaudeStartup.tsx)
