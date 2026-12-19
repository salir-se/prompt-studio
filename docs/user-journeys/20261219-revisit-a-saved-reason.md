# UJ · Revisit a saved reason

**Status** Implemented

An author wants a future maintainer to understand why the prompt limits answers to supplied evidence.

## Steps

1. In **Write → Markdown**, select “only the supplied evidence” and choose **Annotate**.
2. Enter “Keep claims grounded in documents the reader can check.” Choose **Add note**, then
   **Apply changes**.
3. Reopen the project and prompt. Open **Notes** and jump from the explanation to the original passage.
4. Check **Final prompt** against the original text.

## Recovery

If later edits detach the note, select the replacement passage and choose **Attach to selection** in
**Notes**.

## Outcome

The maintainer can recover the reason at the original passage. The explanation stays out of the final
prompt.

**Job** [Preserve instruction intent](../jtbd/20261219-preserve-instruction-intent.md).

**Depends on** [Save a reasoning note](../user-stories/20261219-save-a-reasoning-note.md).

**Related** [Annotation guide](../user-guide.md#explain-a-passage-with-a-reasoning-note).
