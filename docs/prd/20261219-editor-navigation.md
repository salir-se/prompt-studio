# PRD · Editor navigation and deep links

**Status** Implemented

Reviewers need to follow a link to a specific passage and return to the view they came from.

## Scope and success criteria

- Represent the selected document, view and relevant selection in browser history. Support Back and
  Forward after navigating to a document or panel.
- Reopen the saved context from a copied address without embedding private input or submitting a
  command.

## Risks and boundaries

Links must respect project identity. A copied address does not transfer local draft text or authorize a
project switch.

## Delivery

- [Return to the loading plan](../user-stories/20261219-return-to-the-loading-plan.md)

## Implementation

- [src/hooks/editor-links.ts](../../src/hooks/editor-links.ts)
- [src/hooks/studio-links.tsx](../../src/hooks/studio-links.tsx)
