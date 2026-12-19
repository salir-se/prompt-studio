# UJ · Question a tracking rule

**Status** Proposed

A prompt author is unsure whether the **Output** section should require `tracking` when the service has
no number.

## Steps

1. Select the passage, choose **Add comment** and ask “Should the field be omitted when the number is
   unknown? Explain using the contract. Leave the text unchanged for now.”
2. Apply the comment and ask the connected LLM to inspect the section, the consumer’s contract and a
   sample response.
3. Review the answer alongside the question. Check why `null` would satisfy a required nullable field
   and why omission would fail.
4. Challenge an assumption or accept the explanation. If it informs future edits, save the agreed
   rationale as a reasoning note before closing the discussion.

## Recovery

If the contract is silent, keep the question open and ask the consumer what it expects. A text change
alone does not answer the question.

## Outcome

The author can revisit the question and supporting evidence before closing it. The author decides
whether a rewrite is necessary.

**Job** [Resolve a prompt design question with an LLM](../jtbd/20261219-resolve-section-questions.md).

**Related** [Agent review comments](../mcp.md#review-comments).
