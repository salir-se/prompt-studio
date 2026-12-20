# PRD · Agent change reports

**Status** Implemented

Reviewers need to compare an agent’s revision with the feedback that prompted it.

## Scope and success criteria

- When a CLI or MCP edit changes an attached open passage, retain the previous and replacement text with
  a timestamp and mark the review resolved.
- Keep the thread available for inspection or reopening until the reviewer closes it. A deletion keeps
  the original quote in the report.

## Risks and boundaries

Movement alone, detached anchors and edits elsewhere must not create spurious resolutions. The recorded
difference cannot establish the quality of an answer.

**Depends on** [Passage review comments](20261219-review-comments.md).

## Delivery

- [Inspect an agent’s revision](../user-stories/20261219-inspect-an-agent-revision.md)

## Implementation

- [src/design/agent-reviews.ts](../../src/design/agent-reviews.ts)
- [src/control/annotation-commands.ts](../../src/control/annotation-commands.ts)
