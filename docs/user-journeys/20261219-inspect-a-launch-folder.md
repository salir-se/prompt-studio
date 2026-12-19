# UJ · Inspect a launch folder

**Status** Implemented

A developer has a local Git checkout with root instructions and a nested UI project.

1. Under **Bring a project**, enter the checkout path and choose **Preview Claude Code import**.
2. At the repository root, read the numbered instructions. Inspect an imported file and use
   **Back to sequence** to return to the list.
3. Choose `ui/` under **Launch folder**. Identify the additional instructions and the agent
   available for delegation there.
4. Close the preview once the launch folder is clear. The checkout and saved graph remain unchanged.

If a skill is absent from the numbered list, check **Discovered at startup** for its invocation trigger.

**Related** [Predict startup context](../jtbd/20261219-predict-startup-context.md) and
[the startup guide](../user-guide.md#preview-claude-code-startup).

**Depends on** [Preview startup instructions](../user-stories/20261219-preview-startup-instructions.md).
