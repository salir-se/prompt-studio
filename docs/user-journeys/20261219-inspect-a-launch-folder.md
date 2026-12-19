# UJ · Inspect a launch folder

**Status** Implemented

A developer has a local checkout with root instructions and a nested UI project.

## Steps

1. Under **Bring a project**, enter the checkout path and choose **Preview Claude Code import**.
2. At the root, read the numbered instructions. Open an imported file, then choose **Back to sequence**.
3. Choose `ui/` under **Launch folder**. Identify the additional instructions and the agent available
   for delegation there.
4. Close the preview once the launch folder is clear.

## Recovery

If a skill is absent from the numbered list, check **Discovered at startup** for its invocation trigger.

## Outcome

The developer can explain which instructions change with the launch folder. The checkout and saved graph
remain unchanged.

**Job** [Predict startup context](../jtbd/20261219-predict-startup-context.md).

**Depends on** [Preview startup instructions](../user-stories/20261219-preview-startup-instructions.md).

**Related** [Startup guide](../user-guide.md#preview-claude-code-startup).
