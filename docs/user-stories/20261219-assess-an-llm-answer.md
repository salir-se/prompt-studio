# US · Assess an LLM answer without an edit

**Status** Proposed

As a prompt designer, I want to challenge a recommendation before deciding whether the passage needs a
rewrite.

## Acceptance examples

- **Given** a question with a recommendation to keep the wording, **when** I reopen the discussion,
  **then** I can read the original question, the answer and its supporting evidence together.
- **Given** a required nullable tracking field, **when** I ask whether omission is acceptable, **then**
  the answer cites the contract and explains why an explicit `null` is valid while omission fails.
- **Given** no agreed rule for a missing value, **when** I ask the same question, **then** the answer
  identifies the unknown consumer requirement and leaves the text unchanged.

**Requirement** [Reasoned answers to section questions](../prd/20261219-reasoned-section-answers.md).

## Related journeys

- [Question a tracking rule](../user-journeys/20261219-question-a-tracking-rule.md)

## Evidence needed

Demonstrate both cases in the same discussion. Reopen it and confirm the question,
answer and supporting evidence survive with no change to the Markdown. The existing
[change report](../prd/20261219-review-change-reports.md) covers edits only.
