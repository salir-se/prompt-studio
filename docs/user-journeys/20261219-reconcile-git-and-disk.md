# 20261219-reconcile-git-and-disk · Reconcile Git and disk changes

| Scope | Description |
| --- | --- |
| Primary user | Returning author with read access to the original Git checkout and permission to edit its Studio project. |
| Trigger | After a break, a teammate’s commit and a further disk edit overlap the author’s saved rule. |
| Job to be done | When a source changes while I am away, I want to compare each contribution so I can keep the intended rule without losing anyone’s work. See [Catch up after time away](../jtbd/20261219-reconcile-external-changes.md). |
| Starting conditions | The last reviewed text, Studio edit, committed version and working file are available for the same document. |
| Success | The author can justify the resulting rule and each rejected edit, verify the saved design and confirm the commit and working file are intact. |
| Map status | Proposed experience · Owner [change author](README.md#run-the-walkthrough) · Last reviewed 2026-12-20 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Find competing edits | Open the saved project and choose **Refresh from Git and disk → Preview changes**. | What changed while I was away? | The same file changed in several places. | The preview identifies the affected rule. |
| Separate contributions | Compare the last reviewed text with the Studio copy, Git commit and file on disk. | Which edit belongs to whom? | Disk includes both committed and later work. | The author can describe each difference against the baseline. |
| Choose the rule | Keep one version or combine edits manually and check the result against the original intent. | Would this discard a requirement? | One version may omit an unrelated fix. | The author accounts for each accepted and rejected change. |
| Verify the refresh | Apply reviewed changes, reopen the rule and check detached notes, loading order and the local checkout. | Did the explanation still follow the rule? | A correct text merge can detach a note. | The author verifies the saved rule and design against the plan and the checkout against its prior state. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Choose the rule | The source changes mid-review. | Preview again before applying anything. | Return to Separate contributions with fresh versions. |
| Verify the refresh | The wrong version was applied. | Before editing again, use **Refresh history → Roll back last refresh**. | Check the restored state and return to Find competing edits. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One returning author per imported project with all three competing edits. Start at the first refresh preview. Exclude practice attempts. Allow 48 hours per starter.
- **Completion rate** — Share of distinct starters who explain the resolved edits and verify the checkout and design within 48 hours. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first refresh preview to a verified resolution with the source checkout intact. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Compare the commit and working file before and after review. Ask the author to account for the detached notes.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Automated check — After refresh and reload, Studio showed the committed version. The working file, commit and loading sequences were intact. | [Chromium with CLI and MCP](../../tests/e2e/startup-control.spec.ts) · 2026-12-20 | Can a participant verify this outcome unaided? | Change author · Record the walkthrough separately. |
| Hypothesis — Authors may mistake the disk version for the last commit. | Untested · 2026-12-19 | Would separate comparisons against the last reviewed text help? | Change author · Ask authors to identify a change present only on disk before applying the refresh. Decision date open. |

**Previous visit** [Extend a saved project](20261219-extend-a-saved-project.md).

**Related** [Refresh boundaries](../user-guide.md#imported-claude-code-project).

## Product requirements

- [Document discovery](../prd/20261219-document-discovery.md)
- [Source reconciliation](../prd/20261219-source-refresh.md)

## Delivery stories

- [Find the source of a document](../user-stories/20261219-find-a-source-file.md)
- [Choose between Git and disk edits](../user-stories/20261219-review-competing-edits.md)
- [Undo an applied refresh](../user-stories/20261219-undo-a-refresh.md)
- [Adopt a newly committed skill](../user-stories/20261219-adopt-an-external-skill.md)
