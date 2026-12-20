# US · Publish a reviewed branch

**Status** Implemented

As a prompt author, I want to give my team a review link without replacing the source branch.

## Acceptance examples

- **Given** an authorized repository, a new branch and a title, **when** I publish the reviewed project,
  **then** the response identifies the new branch’s pull request.
- **Given** a target with a conflicting existing reference file, **when** I try to publish a different
  version over it, **then** publication stops before overwriting that file.

**Requirement** [GitHub publication](../prd/20261219-github-publication.md).

## Related journeys

- [Share a reviewable change](../user-journeys/20261219-share-a-reviewable-change.md)

## Verified by

- [server/github-publish.test.ts](../../server/github-publish.test.ts)
- [server/github-publish.references.test.ts](../../server/github-publish.references.test.ts)
