# PRD · Loading plans

**Status** Implemented

Designers need to distinguish independent starts, unconditional steps and triggered branches in a
multi-document project.

## Scope and success criteria

- Let authors preview suggestions from project files and remove or undo suggestions before saving.
- Allow independent entry points and ordered steps. Preserve conditional links when changing a simple
  sequence.
- Show all sequences or focus on one. Store accepted changes in the project graph. Removing a step
  leaves its document available.

## Risks and boundaries

Ambiguous forks and stale revisions make an automatic rewrite unsafe. Refuse an unsafe append. Saving
the graph neither runs the agent nor rewrites its instructions.

**Related decision** [Represent loading plans as project data](../adr/20261220-declared-plans.md) (proposed).

## Delivery

- [Append a step to one sequence](../user-stories/20261219-append-a-step.md)
- [Review suggested loading paths](../user-stories/20261219-review-loading-suggestions.md)
- [Focus on one sequence](../user-stories/20261219-focus-on-one-sequence.md)

## Implementation

- [src/prompt-repo/context-graph.ts](../../src/prompt-repo/context-graph.ts)
- [src/components/ContextExplorer.tsx](../../src/components/ContextExplorer.tsx)
- [src/control/workspace-commands.ts](../../src/control/workspace-commands.ts)
- [src/prompt-repo/claude-context.ts](../../src/prompt-repo/claude-context.ts)
