# UJ · Reconcile Git and disk changes

**Status** Proposed

An author returns to a project imported from the current local Git checkout. A teammate committed a rule
change. The same file has a further uncommitted edit and a separate Studio edit.

## Steps

1. Open the saved project and choose **Refresh from Git and disk → Preview changes**.
2. Compare the last reviewed text with the Studio copy, committed version and file on disk. Identify
   what each change contributes.
3. Select the version to keep or combine the edits manually. Check the merged rule against the author’s
   original intent.
4. Apply reviewed changes. Reopen the affected section, check detached notes and confirm that the saved
   loading order still makes sense.

## Recovery

If the source changes during review, preview again. For a mistaken application, use
**Refresh history → Roll back last refresh** before making another edit.

## Outcome

The author can account for each accepted and rejected change. The working checkout retains its original
committed and uncommitted work.

**Job** [Catch up after time away](../jtbd/20261219-reconcile-external-changes.md).

**Related** [Refresh boundaries](../user-guide.md#imported-claude-code-project).
