# UJ · Simulate a tool timeout

**Status** Proposed

A developer is investigating a delivery estimate invented after an order service timed out.

## Steps

1. Select the target model and relevant skill, then supply representative, non-sensitive variable
   values.
2. Inspect the MCP tool definition. Under **Run → Tool responses**, select a mock for the lookup and
   supply a timeout result.
3. Check every binding before running the prompt. Inspect the captured call mode, result and model
   reply.
4. Compare the conditions with the reported incident and record any differences in tool behavior or
   available context.

## Recovery

If the intended mock is unavailable or points at a different server, stop before running. Resolve the
binding and verify the mock selection first.

## Outcome

The developer can reproduce the timeout scenario without calling the live order service and explain the
limits of the simulation.

**Job** [Reproduce the target environment](../jtbd/20261219-reproduce-the-target-environment.md).

**Related** [Run settings and tool bindings](../user-guide.md#run-and-compare-prompts).
