# PRD · Model connection testing

**Status** Implemented

Developers need to separate provider configuration failures from problems in a prompt.

## Scope and success criteria

- Allow an explicit connection test using the selected provider, model and endpoint. Keep a test of
  draft values separate from saving those values.
- Display a masked indication after saving. Permit testing the same connection without returning the
  stored secret to the input.

## Risks and boundaries

Connection tests may incur a model charge. A successful connection does not validate any prompt
behavior.

## Delivery

- [Check a model connection](../user-stories/20261219-check-a-model-connection.md)

## Implementation

- [src/run/RunSettingsForm.tsx](../../src/run/RunSettingsForm.tsx)
