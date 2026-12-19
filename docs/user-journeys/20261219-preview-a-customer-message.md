# UJ · Preview a customer message

**Status** Proposed

A prompt author wants to inspect the assembled support request before spending money on a run.

## Steps

1. Set a recognizable, non-sensitive sample value for the customer message in **Variables**.
2. Open **Final prompt** and inspect the sample preview. Find the message, its boundaries and the
   surrounding instructions.
3. Compare the preview with the source. Check that the template still contains its placeholder and the
   preview excludes private reasoning notes.

## Recovery

If a placeholder survives in the preview, compare its spelling with the declared variable and check its
sample value. Preview again before sending anything.

## Outcome

The author knows where the sample enters the request and can inspect the assembled text without a model
call.

**Job** [Inspect the final model input](../jtbd/20261219-inspect-final-model-input.md).

**Related** [Sample previews](../user-guide.md#project-workflow).
