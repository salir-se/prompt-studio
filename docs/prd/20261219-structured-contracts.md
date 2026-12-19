# PRD · Structured prompt contracts

**Status** Implemented

Integration authors need a shared definition of the data a prompt accepts and returns.

## Scope and success criteria

- Support design at the document and section scopes. Reject invalid design changes before persistence.
- Validate a supplied JSON sample against the selected contract. Explain why a sample fails and
  distinguish an absent JSON contract from a passing check.

## Risks and boundaries

Checking a sample establishes conformance for that example only. A model can still produce an invalid
reply during a run.

## Delivery

- [Validate an output example](../user-stories/20261219-validate-an-output-example.md)

## Implementation

- [src/panels/PromptDesignPanel.tsx](../../src/panels/PromptDesignPanel.tsx)
- [src/control/design-commands.ts](../../src/control/design-commands.ts)
