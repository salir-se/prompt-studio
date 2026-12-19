# UJ · Walk an order lookup

**Status** Proposed

A designer is checking an order assistant before anyone runs it against a service.

## Steps

1. Open **Design** and trace the workflow with a valid order identifier. Locate the lookup and normal
   response.
2. Repeat the walkthrough with a missing identifier, an unknown order and a service timeout.
3. For each path, compare the instruction governing the decision with the allowed output and exit
   condition.

## Recovery

If a timeout has no exit, add an explicit fallback to the workflow and instructions, then walk that path
again.

## Outcome

The designer can explain the response for each case and identify who handles the handoff. The
walkthrough requires no live tool call.

**Job** [Check the decision logic](../jtbd/20261219-check-decision-logic.md).

**Related** [Workflow design](../guides/zero-to-hero.md#3-choose-an-architecture).
