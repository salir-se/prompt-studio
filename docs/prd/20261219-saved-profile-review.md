# PRD · AI review of a saved prompt

**Status** Implemented

Reviewers need to know whether a model assessment still applies to the saved source they are reading.

## Scope and success criteria

- Use the saved project identity, revision and verification profile for the review. Identify the source
  associated with the result.
- Require a refresh for a stale project and reject evidence for another saved source.

## Risks and boundaries

Stale evidence can mislead reviewers after concurrent editing. This assessment is separate from
deterministic checks and evaluation runs.

## Delivery

- [Recognize stale review evidence](../user-stories/20261219-reject-stale-review-evidence.md)

## Implementation

- [src/panels/semantic-verification-client.ts](../../src/panels/semantic-verification-client.ts)
- [server/verify-project.ts](../../server/verify-project.ts)
