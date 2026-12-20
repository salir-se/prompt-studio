# ADR · Apply a reviewed refresh against a known baseline

**Status** Proposed · 2026-12-20

**Related** [Source reconciliation](../prd/20261219-source-refresh.md)

## Context

The last reviewed copy, a Studio edit, the current commit and an uncommitted file can all
differ. The checkout can change while a reviewer considers a conflict.

## Proposal

Keep the baseline for a linked import locally. Preview the relevant versions together and
require a decision for each affected document. Recheck the review token and project revision
before applying. Keep a local checkpoint for rollback and refuse to replace subsequent work.
Leave the checkout untouched.

## Alternatives and consequences

Replacing the project from disk loses independent edits. Comparing only the current texts
hides which side changed. Retaining a baseline costs local storage, and a stale review needs
another preview. Rollback restores the comparison baseline as well as the Studio text.

**Verified by** [stale decisions and rollback after recovery](../../server/project-refresh.test.ts)
and [private draft protection](../../tests/e2e/project-refresh.spec.ts).
