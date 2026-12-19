# JTBD · Trace what reaches each agent

When an agent delegates a task, I want to trace which parts of each file reach each participant
so I can explain why two agents working on the same request might behave differently.

## How I know I have succeeded

For a skill used by a reviewer, I can identify who sees its description, who receives its full
instructions, what triggers that handoff, and which result returns to the caller. I can distinguish
predictions from observations backed by a run.

**Related** [File effects](../user-guide.md#record-how-a-file-affects-context) describe the information
that crosses a boundary. [Predict startup context](20261219-predict-startup-context.md) covers the initial load.

**Journey** [Trace a delegated review](../user-journeys/20261219-trace-a-delegated-review.md).
