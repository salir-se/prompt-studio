# UJ · Restore a working prompt

**Status** Proposed

A maintainer discovers that a recent rewrite broke the order assistant. Other documents have changed
since the last successful run.

## Steps

1. Preserve current work and identify the earlier document revision associated with a passing case in
   **Versions**.
2. Check the scope of the restore. Restore the earlier document as a new revision and reopen it.
3. Compare the text, reasoning notes and contract with the known-good version. Recheck the failing case
   under the same conditions.
4. Confirm that the intervening versions and unrelated document edits remain available.

## Recovery

If the selected checkpoint would replace the whole project, cancel and locate a document revision. If
the case still fails, inspect the runtime inputs before trying another restore.

## Outcome

The maintainer can show the recovered behavior and matching design while retaining the evidence needed
to investigate the regression.

**Job** [Recover a known-good version](../jtbd/20261219-recover-a-known-good-version.md).

**Related** [Document version history](../user-guide.md#project-workflow).
