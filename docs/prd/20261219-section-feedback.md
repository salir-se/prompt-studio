# PRD · Section feedback previews

**Status** Implemented

Authors inspecting a long prompt need to find the feedback that belongs to a particular section.

## Scope and success criteria

- Associate a highlight with the innermost section containing its full range. Display previews in
  reading order.
- Include only attached open comments in the review count. Preserve saved annotation order when
  computing the display.

## Risks and boundaries

Counting reasoning notes as unresolved feedback would overstate review work. A detached note requires
separate attention.

**Depends on** [Reasoning notes](20261219-reasoning-notes.md) and [Passage review comments](20261219-review-comments.md).

## Delivery

- [Inspect section feedback](../user-stories/20261219-inspect-section-feedback.md)

## Implementation

- [src/design/annotations.ts](../../src/design/annotations.ts)
- [src/components/Inspector.tsx](../../src/components/Inspector.tsx)
