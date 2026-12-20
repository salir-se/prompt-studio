# US · Recover an unfinished section comment

**Status** Implemented

As a reviewer, I want to finish a private comment after a reload before sharing it.

## Acceptance examples

- **Given** an unfinished comment in the section editor, **when** I refresh the tab, **then** the text
  and editing context return.
- **Given** a staged comment in that draft, **when** I reload before applying, **then** the feedback
  stays private until I apply the section edit.

**Requirement** [Private draft recovery](../prd/20261219-draft-recovery.md).

## Related journeys

- [Resume an interrupted draft](../user-journeys/20261219-resume-an-interrupted-draft.md)
- [Question a tracking rule](../user-journeys/20261219-question-a-tracking-rule.md)

## Verified by

- [tests/e2e/graph-edit-recovery.spec.ts](../../tests/e2e/graph-edit-recovery.spec.ts)
- [tests/e2e/mcp-annotations.spec.ts](../../tests/e2e/mcp-annotations.spec.ts)
