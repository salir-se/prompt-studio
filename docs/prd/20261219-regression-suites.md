# PRD · Regression suite authoring

**Status** Implemented

Testers need to save examples of past failures without paying for a model request while authoring a
test.

## Scope and success criteria

- Save named cases with stable IDs, inputs, expectations and checks against the open prompt. Reflect CLI
  and MCP saves in the editor.
- Reject duplicate case IDs, invalid target prompts and stale revisions. Preserve private per-case tool
  overrides during agent updates.

## Risks and boundaries

Saving a case records an expectation. It does not evaluate the prompt. Concurrent edits must not erase
the local test being written.

## Delivery

- [Save a regression case](../user-stories/20261219-save-a-regression-case.md)

## Implementation

- [src/control/evaluation-commands.ts](../../src/control/evaluation-commands.ts)
- [src/run/SuiteEditor.tsx](../../src/run/SuiteEditor.tsx)
- [server/run/eval-validation.ts](../../server/run/eval-validation.ts)
