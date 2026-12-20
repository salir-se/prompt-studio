# US · Inspect the prompt behind a run

**Status** Implemented

As a tester, I want to see the exact draft used to generate an answer so I can investigate it later.

## Acceptance examples

- **Given** a draft and selected research skill, **when** I run the prompt, **then** the request
  includes that source, the skill and the selected inputs.
- **Given** a saved test selected by link, **when** I reopen it for inspection, **then** Studio loads
  its settings without starting another run.

**Requirement** [Single prompt runs](../prd/20261219-single-runs.md).

## Related journeys

- [Preview a customer message](../user-journeys/20261219-preview-a-customer-message.md)
- [Simulate a tool timeout](../user-journeys/20261219-simulate-a-tool-timeout.md)

## Verified by

- [src/run/RunWorkspace.test.tsx](../../src/run/RunWorkspace.test.tsx)
