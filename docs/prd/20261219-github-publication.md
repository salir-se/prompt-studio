# PRD · GitHub publication

**Status** Implemented

An author sharing a project needs one review link even if GitHub accepts the push before PR creation
fails.

## Scope and success criteria

- Require an authorized repository, a new branch and a pull request title. Check that the source still
  matches the expected base.
- Record a successful push and allow a retry to create or locate the PR for the same revision without
  duplicating the commit.

## Risks and boundaries

Refuse to overwrite an unrelated or moved remote branch. Publication is explicit and stops at opening a
pull request.

## Delivery

- [Publish a reviewed branch](../user-stories/20261219-publish-a-reviewed-branch.md)
- [Retry a pull request after a push](../user-stories/20261219-retry-a-pr-request.md)

## Implementation

- [server/github-publish.ts](../../server/github-publish.ts)
