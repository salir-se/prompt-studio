# UJ · Plan a conditional review

**Status** Proposed

A prompt designer has a general session brief, a coding guide and a specialist review skill.

## Steps

1. Start a loading sequence with the session brief as its entry point. Add the coding guide as the next
   step.
2. Create the review path and connect it with a branch from the guide. Describe when the specialist
   skill is invoked.
3. Use **Overview** to check how the paths connect, then **Focus** to walk the normal session and review
   path separately.
4. Save the sequence, reopen it and confirm the intended order and trigger.

## Recovery

If the skill appears on every startup, remove it from the unconditional steps and check the branch
again. Keep the underlying file.

## Outcome

The designer can walk both paths and explain when the review begins. Saving this plan leaves the agent’s
runtime configuration unchanged.

**Job** [Design a loading sequence](../jtbd/20261219-design-a-loading-sequence.md).

**Related** [Planning a sequence](../user-guide.md#trace-how-a-project-loads-documents).
