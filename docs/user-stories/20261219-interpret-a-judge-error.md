# US · Interpret a judge error

**Status** Implemented

As a reviewer, I want to distinguish a failed assessment from a verdict on either prompt.

## Acceptance examples

- **Given** a comparison with an optional judge, **when** the judge produces invalid output, **then**
  the result shows a judge error and no invented winner.
- **Given** multiple cases, **when** the judge fails for one case, **then** the other cases can still
  produce evidence.

**Requirement** [Prompt version comparison](../prd/20261219-version-comparison.md).

## Related journeys

- [Compare a rewrite](../user-journeys/20261219-compare-a-rewrite.md)

## Verified by

- [server/run/evaluation-service.test.ts](../../server/run/evaluation-service.test.ts)
