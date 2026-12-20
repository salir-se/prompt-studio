# PRD · Prompt version comparison

**Status** Implemented

Maintainers deciding whether to adopt a revision need comparable outputs and a clear separation between
automatic checks and model opinion.

## Scope and success criteria

- Resolve the baseline to a real Git tag. Compare against a chosen candidate while preserving the
  working source.
- Display each version’s output and checks per case. Keep any explicitly requested judge result separate
  from the objective checks.

## Risks and boundaries

Reject an invalid tag. A model judge can fail independently of the prompt. Preserve such errors without
turning them into a tie or a pass.

**Depends on** [Suite execution](20261219-suite-execution.md).

## Delivery

- [Compare a draft to a tagged version](../user-stories/20261219-compare-a-draft-to-a-tag.md)
- [Interpret a judge error](../user-stories/20261219-interpret-a-judge-error.md)

## Implementation

- [server/run/eval-versions.ts](../../server/run/eval-versions.ts)
- [server/run/evaluation-service.ts](../../server/run/evaluation-service.ts)
- [src/run/EvaluationResults.tsx](../../src/run/EvaluationResults.tsx)
