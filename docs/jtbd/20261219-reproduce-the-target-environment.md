# JTBD · Reproduce the target environment

When an agent behaves differently in production, I want to reproduce the conditions that matter
to the prompt so I can isolate the cause without affecting real customers.

## How I know I have succeeded

I can identify the model, variable values, skills and MCP tools involved, explain which calls
are simulated and reproduce a timeout with a controlled response. I can state what still differs
from the target setup before I draw a conclusion.

**Related** [Running prompts](../user-guide.md#run-and-compare-prompts) and
[tools and contracts](../guides/zero-to-hero.md#4-contracts-and-tools).

**Journey** [Simulate a tool timeout](../user-journeys/20261219-simulate-a-tool-timeout.md).
