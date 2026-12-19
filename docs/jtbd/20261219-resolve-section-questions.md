# JTBD · Resolve a prompt design question with an LLM

**Status** Proposed

When I am unsure whether a prompt section will produce the intended behavior, I want to ask an
LLM a question about that passage and get a recommendation I can evaluate before deciding what
to change.

## What a useful answer looks like

In the **Output** section, I ask, “Should the agent omit the tracking number when it is unknown?”

If the output contract requires the field and allows a null value, the LLM can explain that
omitting the field would fail validation and recommend returning `null`. If the contract says
nothing about missing values, I want the LLM to flag that uncertainty and ask what the consumer
expects.

## How I know the question is resolved

- I can read the original question and the LLM’s answer alongside the passage they concern.
- I can see which requirement, test, or example supports the recommendation and the consequence
  of choosing a different approach.
- I can challenge the answer or accept it, including a recommendation to keep the wording.
  Asking a question alone leaves the prompt unchanged.

## Current support

[Section comments](../user-guide.md#ask-for-a-change) let me ask a connected agent about a
passage. The [changes report](../mcp.md#review-comments) records edits. To validate this job,
demonstrate a reasoned answer that stays with the question even when the passage needs no edit.

**Related** [Preserve instruction intent](20261219-preserve-instruction-intent.md) covers keeping
the rationale once I have made a decision.
