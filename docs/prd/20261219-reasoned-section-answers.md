# PRD · Reasoned answers to section questions

**Status** Proposed

A prompt designer asking about a contract needs a justified answer before authorizing a rewrite.

## Scope and success criteria

- Preserve the original question and an answer tied to the same passage. Allow an explanation without
  changing Markdown.
- State the relevant requirement, example or test, explain the consequence of an alternative and
  identify missing evidence.
- Let the reviewer question the conclusion or accept it. Keep approval to edit separate from asking for
  advice.

## Risks and boundaries

Existing reports record text differences. A changed highlight cannot establish that the LLM answered the
question. A missing contract must remain an explicit uncertainty.

**Depends on** [Passage review comments](20261219-review-comments.md).

## Delivery

- [Assess an LLM answer without an edit](../user-stories/20261219-assess-an-llm-answer.md)

## Current limitations

The current reply format stores the prior text, replacement and timestamp. It has no field for
an explanation that leaves the text unchanged.

- [src/design/agent-reviews.ts](../../src/design/agent-reviews.ts)
- [src/design/annotations.ts](../../src/design/annotations.ts)
