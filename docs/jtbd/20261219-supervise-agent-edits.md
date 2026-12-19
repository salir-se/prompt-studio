# JTBD · Supervise changes live

When I delegate prompt editing to an agent through the CLI or MCP, I want to follow what it
changes in the intended project so I can intervene if it starts solving a different problem.

## How I know I have succeeded

If I ask for an example and the agent also changes the output contract, I can identify the
unexpected edit, locate the affected section and redirect the agent before accepting the change.

**Related** [Tab targeting](../remote-control.md#target-identity) and
[following an agent across refreshes](../user-guide.md#follow-an-agent-across-refreshes).

**Journey** [Supervise an agent edit](../user-journeys/20261219-supervise-an-agent-edit.md).
