# PRD · File effects in context

**Status** Implemented

Maintainers need to distinguish discovery, execution and information actually intended for a model.

## Scope and success criteria

- Allow multiple effects for one path, each with a trigger, profile and destination. Distinguish
  metadata, full text and returned output.
- Keep recorded effects separate from editable prompts. A declared path can describe an asset that is
  absent from the project.

## Risks and boundaries

Descriptions are plans. Recording an effect cannot execute a file, collect a trace or prove what an
agent observed.

**Related decision** [Represent loading plans as project data](../adr/20261220-declared-plans.md) (proposed).

## Delivery

- [Record a delegated file effect](../user-stories/20261219-record-a-delegated-effect.md)

## Implementation

- [src/components/ContextEffects.tsx](../../src/components/ContextEffects.tsx)
- [src/prompt-repo/context-graph.ts](../../src/prompt-repo/context-graph.ts)
