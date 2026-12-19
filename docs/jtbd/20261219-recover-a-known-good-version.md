# JTBD · Recover a known-good version

When a change breaks a previously reliable prompt, I want to restore the version that last
worked together with its design so I can recover quickly and investigate the regression later.

## How I know I have succeeded

I can identify the earlier revision, recover its text, notes and contracts together, and run
the failing case against it. The intervening history remains available and unrelated work
is preserved.

**Related** [Version history](../user-guide.md#project-workflow) and
[the decision to store design metadata separately](../adr/20261201-clean-prompt-markdown.md).

**Journey** [Restore a working prompt](../user-journeys/20261219-restore-a-working-prompt.md).
