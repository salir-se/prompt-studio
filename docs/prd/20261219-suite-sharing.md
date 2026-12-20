# PRD · Sharing selected test suites

**Status** Implemented

Authors need to give a reviewer reusable tests without distributing private runtime configuration.

## Scope and success criteria

- Preview the portable cases before adding them to the project. Exclude tool overrides and run history.
  Reject redacted or server-only input values.
- Keep case and suite IDs stable on import. Require a deliberate export to update the shared copy.

## Risks and boundaries

Free text can contain sensitive data even when structured private fields are blocked. The author must
review it and the recipient must supply their own tool bindings.

**Depends on** [Regression suite authoring](20261219-regression-suites.md).

## Delivery

- [Share one reviewed test suite](../user-stories/20261219-share-one-suite.md)

## Implementation

- [server/run/project-suites.ts](../../server/run/project-suites.ts)
- [src/run/SuiteTransfer.tsx](../../src/run/SuiteTransfer.tsx)
