# UJ · Audit an escalation rule

**Status** Proposed

A reviewer is checking a prompt that requires escalation when an order cannot be found.

## Steps

1. Locate the escalation passage and open **Coverage & requirements → Paragraph coverage**.
2. Read the linked reason and criterion. Inspect whether a check only requires the word “escalate” or
   describes the intended action.
3. Look for a test case that exercises a missing order and checks the resulting handoff. Record which
   evidence is absent or stale.

## Recovery

If a rewrite detached the reason, confirm that it still applies before attaching it to the replacement
passage. Recheck the criterion and any literal text check.

## Outcome

The reviewer can name what the existing checks establish and what further behavior needs testing.

**Job** [Find unverified requirements](../jtbd/20261219-find-unverified-requirements.md).

**Related** [Paragraph coverage](../user-guide.md#check-individual-paragraphs).
