# PRD · Paragraph coverage

**Status** Implemented

A reviewer needs to find passages where a requirement is missing, detached or out of date.

## Scope and success criteria

- Link an attached reasoning note to a saved behavioral criterion and optional required-text checks in
  the applicable scope.
- Classify the block using the saved text, current criterion and required literals. Surface detached
  links separately and allow navigation to source.

## Risks and boundaries

Textual coverage cannot certify a model response. A changed paragraph or missing criterion must trigger
review before relying on an earlier link.

**Depends on** [Reasoning notes](20261219-reasoning-notes.md).

## Delivery

- [Audit paragraph evidence](../user-stories/20261219-audit-paragraph-links.md)

## Implementation

- [src/verification/block-coverage.ts](../../src/verification/block-coverage.ts)
