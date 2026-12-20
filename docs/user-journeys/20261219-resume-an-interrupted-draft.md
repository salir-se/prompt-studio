# 20261219-resume-an-interrupted-draft · Resume an interrupted draft

| Scope | Description |
| --- | --- |
| Primary user | Author with unsaved edits and access to the project in the original browser tab. |
| Trigger | A reload interrupts editing after an agent has updated the saved prompt. |
| Job to be done | When a reload interrupts my draft, I want to recover my place and compare the latest text so I can keep both contributions. See [Resume interrupted work](../jtbd/20261219-resume-interrupted-work.md). |
| Starting conditions | The same project and tab are available. The author can identify the interrupted passage and inspect the newer saved revision. |
| Success | The author resumes at the intended passage and verifies that the saved revision contains both the recovered wording and the agent’s change. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Recover my place | Reload the same tab and look for the interrupted passage, selection and review context. | Is this the work I left open? | The saved version may look familiar. | The author recognizes an unsaved phrase and its section. |
| Protect my wording | Check for a newer saved version and copy the draft before dismissing it. | Which text would I lose? | A newer timestamp alone cannot identify the changes. | A separate copy protects the unsaved contribution. |
| Reconcile the edits | Read the agent’s revision and reapply the intended wording to it. | Did we change the same sentence? | One edit may silently replace the other. | The author can point to both contributions before saving. |
| Confirm the result | Save, reopen the prompt and check the passage against the copy and the agent’s revision. | Did both changes survive? | The most visible phrase may hide a lost edit. | Both contributions appear together in the saved prompt. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Recover my place | The draft is missing. | Inspect recovery journals for the same project and retain the original backup until verified. | Return to Protect my wording or stop if the draft cannot be identified. |
| Reconcile the edits | The two changes express incompatible requirements. | Preserve both copies and clarify intent with the requester. | Resume the comparison after clarification. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One author per interrupted draft with a newer saved revision. Start at the first reload of the interrupted tab. Exclude practice attempts. Allow 24 hours per starter.
- **Completion rate** — Share of distinct starters who reopen the passage and identify both intended contributions within 24 hours. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first reload of the interrupted tab to a reopened passage containing both intended contributions. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Compare the recovered wording and newer revision independently with the final passage and check the author’s original selection.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Authors may dismiss the draft before recognizing the newer edit. | Untested · 2026-12-19 | Would comparing both versions before dismissal protect the draft? | Unassigned · Watch the first action after a reload with overlapping edits. Decision date open. |

**Related** [Draft recovery after a reload](../user-guide.md#follow-an-agent-across-refreshes).

## Product requirements

- [Private draft recovery](../prd/20261219-draft-recovery.md)

## Delivery stories

- [Protect a stale writing draft](../user-stories/20261219-protect-a-stale-draft.md)
- [Recover an unfinished section comment](../user-stories/20261219-recover-a-section-comment.md)
