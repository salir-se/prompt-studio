# US · Watch a connected agent edit

**Status** Implemented

As a prompt author, I want to see the changes my agent makes without reopening the document.

## Acceptance examples

- **Given** an open target tab, **when** the CLI submits a successful edit, **then** I see the new
  Markdown in that editor.
- **Given** no connected editor, **when** the client submits a command, **then** it receives an
  actionable failure without waiting indefinitely.

**Requirement** [Live editor control](../prd/20261219-live-editor-control.md).

## Related journeys

- [Supervise an agent edit](../user-journeys/20261219-supervise-an-agent-edit.md)

## Verified by

- [tests/e2e/control-channel.spec.ts](../../tests/e2e/control-channel.spec.ts)
- [server/control-hub.test.ts](../../server/control-hub.test.ts)
