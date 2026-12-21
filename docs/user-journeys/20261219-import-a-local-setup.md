# 20261219-import-a-local-setup · Import a local setup

| Scope | Description |
| --- | --- |
| Primary user | First-time Studio user with a local Git checkout and permission to save a project. |
| Trigger | A developer needs to edit an existing review skill without disturbing the checkout. |
| Job to be done | When I inherit an agent setup, I want to import an editable copy so I can work on its skills while preserving their sources. See [Bring an existing setup into Studio](../jtbd/20261219-import-an-existing-setup.md). |
| Starting conditions | The checkout contains `CLAUDE.md` and a review skill but no `prompts/` directory. The developer can compare the original files locally. |
| Success | The developer reopens a saved skill edit, traces it to the correct source and verifies that the source file is unchanged. |
| Map status | Proposed experience · Owner [change author](README.md#run-the-walkthrough) · Last reviewed 2026-12-20 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Identify the source | Locate the review skill in the checkout and note its path and contents. | Which copy am I starting from? | The repository has no prompts directory. | The developer has a reference for comparison. |
| Check what will transfer | Enter the path under **Bring a project**, choose **Preview Claude Code import** and select the launch folder. | Which files can I edit afterward? | Local-only instructions may appear in the preview. | The developer identifies the startup order, review trigger and exclusions. |
| Open the imported skill | Choose **Import as project**, follow the **Context graph** to the skill in **Write** and inspect **Files on disk**. | Is this the right skill? | Several skills may share a name. | The displayed path matches the reference. |
| Verify the copy | Save a small Studio edit, reopen the project and compare the file on disk. | Did the change stay in Studio? | A saved edit alone leaves the destination unclear. | The edit persists in Studio and the source still matches the original. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Check what will transfer | An expected file is absent. | [Inspect the launch folder](20261219-inspect-a-launch-folder.md) and check exclusions. | Repeat the preview or stop if the essential file is local only. |
| Check what will transfer | Only one skill is needed in the current project. | Choose **Add existing → Claude Code loading sequence**, select the skill and review the copy before saving. | Verify the copy and confirm the loading sequence is unchanged. |
| Check what will transfer | Studio rejects the browser address during import. | Check the root and launch folder. Open the trusted Studio address or share the error details with the operator. | Reopen the preview and retry the import. |
| Open the imported skill | The source path differs from the original. | Leave the skill untouched and check the chosen checkout. | Return to Identify the source. |
| Open the imported skill | A linked guide is still in the checkout. | Open the Source node in Graph. Choose **Import into project** to edit a copy. | Verify the copy. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One first-time developer per eligible checkout. Start at the first import preview. Exclude practice attempts. Allow 24 hours per starter.
- **Completion rate** — Share of distinct starters who reopen the edit and verify its original source is unchanged within 24 hours. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first import preview to a reopened edit with a verified, unchanged source. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Compare file contents before and after the edit and ask the developer to explain one exclusion.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Automated check — Previewing a link left the project revision unchanged. An edit to the imported guide survived reload and the checkout stayed clean. | [Chromium source preview and import](../../tests/e2e/claude-startup.spec.ts) · 2026-12-21 | Can a developer distinguish Source from Found before opening a file? | Change author · Check during the next walkthrough. |
| Automated check — After switching away and resuming the imported project, the edited skill was readable and its source file was unchanged. | [Chromium with CLI and MCP](../../tests/e2e/startup-control.spec.ts) · 2026-12-20 | Can a participant verify this outcome unaided? | Change author · Record the walkthrough separately. |
| A developer could preview CLAUDE.md but received only “Forbidden” on import through a forwarded port. | [Issue #117](https://github.com/salir-se/prompt-studio/issues/117) · 2026-12-20 | Can the developer identify the source folder and recover without losing their place? | Change author · Verify the next import through the configured browser address. |
| Hypothesis — A developer may expect every previewed file to transfer. | Untested · 2026-12-19 | Would showing excluded paths before import help predict the saved project? | Change author · Ask developers to list editable files before importing and compare their predictions with the saved copy. Decision date open. |

**Related** [Import rules](../user-guide.md#preview-claude-code-startup).

**Next visit** [Extend a saved project](20261219-extend-a-saved-project.md).

## Product requirements

- [Import a Claude Code setup](../prd/20261219-startup-import.md)
- [Document discovery](../prd/20261219-document-discovery.md)

## Delivery stories

- [Import a reviewed plan](../user-stories/20261219-import-a-reviewed-plan.md)
- [Find the source of a document](../user-stories/20261219-find-a-source-file.md)
