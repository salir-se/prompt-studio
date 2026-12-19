# UJ · Trace a delegated review

**Status** Proposed

A maintainer needs to explain why a delegated reviewer can use instructions the parent agent has never
seen in full.

## Steps

1. Open the **Context graph** and focus on the sequence that starts the review.
2. Follow the skill from discovery to invocation. Identify the description available to the parent and
   the full text intended for the reviewer.
3. Trace the returned result field back to the parent. Separate the host’s configuration work from text
   entering either context.
4. Compare the plan with independent run evidence if available. Identify any steps whose effect is still
   uncertain.

## Recovery

If a source is only declared, check its path in the checkout. Leave the effect unconfirmed when there is
no evidence from a run.

## Outcome

The maintainer can name the trigger, receiving agent and information crossing each boundary, including
which claims are predictions.

**Job** [Trace what reaches each agent](../jtbd/20261219-trace-agent-context.md).

**Related** [File effects](../user-guide.md#record-how-a-file-affects-context).
