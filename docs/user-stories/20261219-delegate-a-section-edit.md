# US · Delegate a section edit

**Status** Implemented

As an author, I want to ask an agent to update a single section while keeping unrelated wording intact.

## Acceptance examples

- **Given** an output section beside other instructions, **when** the agent replaces its body, **then**
  the output card updates and the surrounding text stays byte-identical.
- **Given** the applied section edit, **when** I inspect version history, **then** I can identify the
  edit by its commit message.

**Requirement** [Section editing](../prd/20261219-section-editing.md).

## Related journeys

- [Revise one section](../user-journeys/20261219-revise-one-section.md)
- [Supervise an agent edit](../user-journeys/20261219-supervise-an-agent-edit.md)
- [Request a targeted revision](../user-journeys/20261219-request-a-targeted-revision.md)

## Verified by

- [tests/e2e/mcp-sections.spec.ts](../../tests/e2e/mcp-sections.spec.ts)
