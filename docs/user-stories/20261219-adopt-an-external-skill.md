# US · Adopt a newly committed skill

**Status** Implemented

As a returning author, I want to bring a teammate’s new skill into my project without disturbing my
plan.

## Acceptance examples

- **Given** a new tracked skill and a local-only file, **when** I preview the linked import, **then**
  the skill is offered as an addition and the local-only file stays private.
- **Given** an existing prompt with the same short name, **when** I accept the skill, **then** it gets a
  distinct path while the original prompt and saved sequence stay intact.

**Requirement** [Source reconciliation](../prd/20261219-source-refresh.md).

## Related journeys

- [Reconcile Git and disk changes](../user-journeys/20261219-reconcile-git-and-disk.md)

## Verified by

- [server/project-refresh.test.ts](../../server/project-refresh.test.ts)
