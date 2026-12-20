# US · Retry a pull request after a push

**Status** Implemented

As an author, I want to complete a partially published change without a second push.

## Acceptance examples

- **Given** GitHub accepted the push but PR creation failed, **when** I retry the unchanged request,
  **then** Studio returns the PR link without creating a duplicate commit.
- **Given** the requested branch now points elsewhere, **when** I try to reuse it, **then** Studio
  refuses to overwrite the remote work.

**Requirement** [GitHub publication](../prd/20261219-github-publication.md).

## Related journeys

- [Share a reviewable change](../user-journeys/20261219-share-a-reviewable-change.md)

## Verified by

- [server/github-publish.test.ts](../../server/github-publish.test.ts)
- [server/github-publish.references.test.ts](../../server/github-publish.references.test.ts)
