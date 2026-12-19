# JTBD · Check the decision logic

When a prompt includes decisions and tool calls, I want to follow each possible path so I can
spot cases where the agent would have to invent the next step.

## How I know I have succeeded

For an order lookup, I can explain what happens when the order exists, the identifier is missing,
the lookup returns no match or the tool fails. Each path ends in a permitted response or an
explicit handoff, and I can point to the instruction that governs it.

**Related** [Choosing a workflow](../guides/zero-to-hero.md#3-choose-an-architecture) and
[defining a reliable interface](20261219-define-a-reliable-interface.md).

**Journey** [Walk an order lookup](../user-journeys/20261219-walk-an-order-lookup.md).
