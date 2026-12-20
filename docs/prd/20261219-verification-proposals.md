# PRD · Review of proposed checks

**Status** Implemented

An author wants help making instructions testable while retaining the decision about what a valid answer
must do.

## Scope and success criteria

- Allow an agent to propose a concrete rule or behavioral criterion for a prompt or section. Show its
  scope and pending state.
- Allow the person to edit, accept or reject a proposal. Persist only the accepted version and report
  the decision to the agent.

## Risks and boundaries

A suggested check must not become binding through submission alone. Preserve unsaved work if the
verification panel cannot open.

## Delivery

- [Decide on an agent’s proposed check](../user-stories/20261219-decide-on-a-check.md)

## Implementation

- [src/control/verification-commands.ts](../../src/control/verification-commands.ts)
