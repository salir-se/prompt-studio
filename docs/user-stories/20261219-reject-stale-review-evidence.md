# US · Recognize stale review evidence

**Status** Implemented

As a reviewer, I want to avoid relying on a model verdict about an earlier document.

## Acceptance examples

- **Given** a saved project profile, **when** I request a review, **then** the request identifies the
  saved scope without submitting a browser replacement for the criteria.
- **Given** a response tied to another source, **when** the result arrives, **then** Studio refuses to
  present it as a current verdict.

**Requirement** [AI review of a saved prompt](../prd/20261219-saved-profile-review.md).

## Related journeys

- [Audit an escalation rule](../user-journeys/20261219-audit-an-escalation-rule.md)

## Verified by

- [src/panels/semantic-verification-client.project.test.ts](../../src/panels/semantic-verification-client.project.test.ts)
