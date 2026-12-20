# PRD · Source reconciliation

**Status** Implemented

Returning authors need to review upstream changes against a local working copy that may have diverged.

## Scope and success criteria

- For a linked startup import, distinguish the previous baseline, Studio text, current committed text
  and eligible uncommitted changes. Ordinary Git refresh compares committed sources.
- Support a per-document choice, including a manual merge. Recheck the reviewed sources and project
  revision before applying.
- Offer newly eligible tracked files as independent additions. Avoid document name collisions and
  keep local-only instructions outside the shared project.
- Keep a reversible review baseline and preserve unrelated Studio files and the saved plan.

## Risks and boundaries

Do not write reviewed edits into the checkout. Refuse incomplete or stale decisions, and prevent
rollback from overwriting subsequent work.

**Related decision** [Apply a reviewed refresh against a known baseline](../adr/20261220-reviewed-refresh.md) (proposed).

## Delivery

- [Choose between Git and disk edits](../user-stories/20261219-review-competing-edits.md)
- [Undo an applied refresh](../user-stories/20261219-undo-a-refresh.md)
- [Adopt a newly committed skill](../user-stories/20261219-adopt-an-external-skill.md)

## Implementation

- [server/project-refresh.ts](../../server/project-refresh.ts)
- [server/startup-refresh.ts](../../server/startup-refresh.ts)
- [src/prompt-repo/ProjectRefresh.tsx](../../src/prompt-repo/ProjectRefresh.tsx)
