# US · Read a section in isolation

**Status** Implemented

As an agent operator, I want to inspect a parent instruction without including its nested tasks.

## Acceptance examples

- **Given** a parent section with subheadings, **when** the agent reads the parent’s own body, **then**
  the result omits child bodies.
- **Given** a section identifier absent from the open prompt, **when** the agent requests it, **then**
  the command reports a missing target without substituting a different section.

**Requirement** [Section editing](../prd/20261219-section-editing.md).

## Related journeys

- [Revise one section](../user-journeys/20261219-revise-one-section.md)
- [Supervise an agent edit](../user-journeys/20261219-supervise-an-agent-edit.md)

## Verified by

- [src/control/section-commands.test.ts](../../src/control/section-commands.test.ts)
