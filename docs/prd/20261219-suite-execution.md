# PRD · Suite execution

**Status** Implemented

Testers need to distinguish failed checks from provider errors and know which case definition was used.

## Scope and success criteria

- Validate cases and candidates before invoking a provider. Require explicit permission for paid
  evaluation commands.
- Store per-case outputs, checks and errors with the suite snapshot. Keep completed results stable
  across subsequent suite edits.

## Risks and boundaries

An execution error cannot count as a passing case. Reject requests that address a different active
project.

**Depends on** [Regression suite authoring](20261219-regression-suites.md).

## Delivery

- [Run a regression suite](../user-stories/20261219-run-a-regression-suite.md)

## Implementation

- [server/run/evaluation-service.ts](../../server/run/evaluation-service.ts)
- [src/control/evaluation-commands.ts](../../src/control/evaluation-commands.ts)
