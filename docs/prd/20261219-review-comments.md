# PRD · Passage review comments

**Status** Implemented

Reviewers need to identify the exact passage under discussion even when several sections contain similar
instructions.

## Scope and success criteria

- Anchor the original comment to a quote and position. Keep a draft private until the author applies it.
- Expose applied open comments with their document and available section identity to CLI and MCP
  clients. Remove resolved items from the pending queue.

## Risks and boundaries

Never guess between identical occurrences. Preserve unfinished human edits. A review request stays
separate from a persistent reasoning note.

## Delivery

- [Share an applied section question](../user-stories/20261219-share-an-applied-question.md)
- [Identify a repeated quote](../user-stories/20261219-disambiguate-a-quote.md)

## Implementation

- [src/control/annotation-commands.ts](../../src/control/annotation-commands.ts)
- [src/design/annotations.ts](../../src/design/annotations.ts)
