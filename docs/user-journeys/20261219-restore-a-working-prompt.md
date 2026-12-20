# 20261219-restore-a-working-prompt · Restore a working prompt

| Scope | Description |
| --- | --- |
| Primary user | Maintainer with permission to restore a document revision and rerun its evaluation. |
| Trigger | A recent rewrite broke the order assistant after unrelated documents had also changed. |
| Job to be done | When an edit breaks a reliable prompt, I want to recover its earlier text and design so I can restore behavior while retaining later work. See [Recover a known-good version](../jtbd/20261219-recover-a-known-good-version.md). |
| Starting conditions | Current work can be preserved. A passing case identifies an earlier document revision and its run settings. |
| Success | The recovered prompt passes the case with the expected notes and contract. Intervening history and unrelated edits remain available. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Find the passing revision | Preserve current work and match the last passing case to a document revision in **Versions**. | Which revision actually passed? | A nearby checkpoint may include other changes. | The maintainer identifies the document and its prior run conditions. |
| Limit the restore | Review the scope and restore the earlier document as a new revision. | Will this replace anyone else’s work? | A project checkpoint has a wider effect. | The maintainer confirms the target document and new revision. |
| Check the design | Reopen the document and compare text, reasoning notes and contract with the selected revision. | Did I recover the reasons too? | Matching text can hide a changed contract. | All three match the selected design. |
| Confirm the recovery | Rerun the failing case under the same conditions and inspect intervening revisions and unrelated edits. | Is the behavior back and the investigation still possible? | A passing run can obscure missing history. | The case passes and the maintainer locates the later work. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Limit the restore | The checkpoint would replace the whole project. | Cancel and locate a document revision. | Return to Find the passing revision. |
| Confirm the recovery | The same case still fails. | Inspect runtime inputs and tool settings before considering another restore. | Repeat the check under matching conditions or record an unresolved failure. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One maintainer per regressed document with a known passing revision. Start at the first search for the passing revision. Exclude practice attempts. Allow 1 day per starter.
- **Completion rate** — Share of distinct starters who recover the passing behavior and design while preserving later work within 1 day. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first search for the passing revision to a passing rerun with the original design and later work intact. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Compare the contract and notes separately and locate an unrelated edit made after the selected revision.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Maintainers may choose a project checkpoint when they need a single document. | Untested · 2026-12-19 | Would a list of affected documents clarify the scope? | Unassigned · Ask maintainers to predict which edits a proposed restore would touch. Decision date open. |

**Related** [Document version history](../user-guide.md#project-workflow).

## Product requirements

- [Document restoration](../prd/20261219-document-restoration.md)

## Delivery stories

- [Restore one document](../user-stories/20261219-restore-one-document.md)
