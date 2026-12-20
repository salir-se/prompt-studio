# PRD · Single prompt runs

**Status** Implemented

Authors testing a draft need to reproduce the input behind a particular answer even if editing
continues.

## Scope and success criteria

- Run the selected writing snapshot with its supplied variables and selected skills. Preserve the
  captured source beside the result.
- Opening a saved case for inspection must not submit a model request. Starting a run is an explicit
  action.

## Risks and boundaries

Successful generation does not establish compliance. The captured snapshot describes this run and cannot
establish the configuration of an external session.

## Delivery

- [Inspect the prompt behind a run](../user-stories/20261219-inspect-a-run.md)

## Implementation

- [src/run/RunWorkspace.tsx](../../src/run/RunWorkspace.tsx)
- [server/run/run-engine.ts](../../server/run/run-engine.ts)
