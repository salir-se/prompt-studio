# JTBD · Direct a revision

When I already know what needs to change, I want to direct the agent to the exact passage and
state the desired result so it can revise the right part of the prompt.

## How I know I have succeeded

If two sections contain “Reply with JSON”, I can specify which occurrence needs an example,
compare the revision with my request and ask for another pass if the example still lacks a
required field. The other occurrence remains unchanged.

**Related** [Requesting a change](../user-guide.md#ask-for-a-change) and
[agent review comments](../mcp.md#review-comments).

**Journey** [Request a targeted revision](../user-journeys/20261219-request-a-targeted-revision.md).
