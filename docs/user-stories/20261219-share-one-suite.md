# US · Share one reviewed test suite

**Status** Implemented

As an author, I want to let a teammate repeat selected tests without exposing my run setup.

## Acceptance examples

- **Given** an exported suite with two cases, **when** a teammate imports the reviewed file, **then**
  the cases retain their identities and private run history stays local.
- **Given** a case containing a server-only input, **when** I request a portable copy, **then** Studio
  rejects the unsafe export.

**Requirement** [Sharing selected test suites](../prd/20261219-suite-sharing.md).

## Related journeys

- [Share a reviewable change](../user-journeys/20261219-share-a-reviewable-change.md)

## Verified by

- [tests/e2e/project-suites.spec.ts](../../tests/e2e/project-suites.spec.ts)
- [server/run/evaluation-service.test.ts](../../server/run/evaluation-service.test.ts)
