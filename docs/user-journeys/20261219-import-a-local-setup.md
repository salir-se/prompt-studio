# UJ · Import a local setup

**Status** Proposed

A developer opens Studio for the first time. Their local Git checkout includes `CLAUDE.md` and a review
skill. It has no `prompts/` directory.

## Steps

1. Enter the checkout path under **Bring a project** and choose **Preview Claude Code import**.
2. Choose the launch folder. Check the startup order, skill trigger and local-only exclusions before
   importing.
3. Choose **Import as project**. Inspect the saved **Context graph** and open the review skill in
   **Write**.
4. Check **Files on disk** against the original path. Save a small edit in Studio and compare the source
   file on disk.

## Recovery

If an expected file is absent, recheck the launch folder and exclusions. A local-only file can appear in
the preview without being eligible for import.

## Outcome

The developer has an editable project with a traceable source for the skill. The original file is
unchanged.

**Job** [Bring an existing setup into Studio](../jtbd/20261219-import-an-existing-setup.md).

**Related** [Import rules](../user-guide.md#preview-claude-code-startup).

**Next visit** [Extend a saved project](20261219-extend-a-saved-project.md).
