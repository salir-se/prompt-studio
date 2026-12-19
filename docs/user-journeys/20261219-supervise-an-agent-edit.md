# UJ · Supervise an agent edit

**Status** Proposed

An author has two Studio projects open and wants a connected coding agent to add an example to just one
prompt.

## Steps

1. Check the project, document and browser target with the agent. Confirm the saved starting version.
2. Ask the agent to add one example while preserving the output contract. Keep the intended document
   open and follow the edit.
3. Compare the updated example and contract with the starting version before accepting further changes.

## Recovery

If the target is wrong or the contract changes, pause the agent. Inspect the saved revision and correct
the target or unwanted edit before continuing.

## Outcome

The author can identify what changed, who requested it and which project received it. The original
contract still applies.

**Job** [Supervise changes live](../jtbd/20261219-supervise-agent-edits.md).

**Related** [Targeting the correct tab](../remote-control.md#target-identity).
