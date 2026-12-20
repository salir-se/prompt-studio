# 20261219-request-a-targeted-revision · Request a targeted revision

| Scope | Description |
| --- | --- |
| Primary user | Reviewer who can comment on a prompt, direct a connected agent and apply changes. |
| Trigger | Two sections say “Reply with JSON.” Only **Output** needs a complete example. |
| Job to be done | When instructions repeat, I want to direct a revision to the exact passage so I can fix one occurrence and preserve the other. See [Direct a revision](../jtbd/20261219-direct-a-revision.md). |
| Starting conditions | Both occurrences are visible. The reviewer has the required field list and can validate the example. |
| Success | The reviewer verifies that the example in **Output** passes the contract and the other occurrence remains unchanged. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Identify the target | Find both occurrences, select the one in **Output** and note the other section’s wording. | How can I distinguish the two? | The selected words alone are identical. | The reviewer can identify the intended section and the untouched reference. |
| Explain the change | Add and apply a comment requesting a valid example with all required fields. Ask the agent to revise the highlighted passage. | Will the agent follow the selection? | A broad request could invite changes elsewhere. | The request is attached to the intended occurrence. |
| Inspect the revision | When the agent responds, compare before and after text in the **Changes report**. | Which occurrence changed? | The new example may overshadow nearby edits. | The reviewer locates the addition under **Output** and checks the other section. |
| Accept the example | Validate the example, close the thread and apply changes once satisfied. | Are all required fields present? | Valid JSON can still violate the contract. | The saved example passes validation and the other occurrence matches its original. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Inspect the revision | The other section changed too. | Pause the revision and request correction against the original text. | Recheck both occurrences before accepting. |
| Accept the example | A required field is missing. | Have the agent reopen the comment and supply the missing field. | Return to Inspect the revision and validate again. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One reviewer per prompt containing the duplicate instruction. Start at the first selection in **Output**. Exclude practice attempts. Allow 24 hours per starter.
- **Completion rate** — Share of distinct starters who save a valid example in the right section and verify the other occurrence is intact within 24 hours. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first selection in **Output** to a saved, valid example with the second occurrence intact. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Validate with the actual field list and compare both sections against the starting version.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Reviewers may rely on the quoted sentence alone to identify the target. | Untested · 2026-12-19 | Would the section title beside the quote help catch a misplaced edit? | Unassigned · Observe reviewers checking a deliberately misplaced example. Decision date open. |

**Related** [Reviewing a change](../user-guide.md#ask-for-a-change).

## Product requirements

- [Section editing](../prd/20261219-section-editing.md)
- [Section feedback previews](../prd/20261219-section-feedback.md)
- [Structured prompt contracts](../prd/20261219-structured-contracts.md)
- [Passage review comments](../prd/20261219-review-comments.md)
- [Agent change reports](../prd/20261219-review-change-reports.md)

## Delivery stories

- [Delegate a section edit](../user-stories/20261219-delegate-a-section-edit.md)
- [Inspect section feedback](../user-stories/20261219-inspect-section-feedback.md)
- [Validate an output example](../user-stories/20261219-validate-an-output-example.md)
- [Share an applied section question](../user-stories/20261219-share-an-applied-question.md)
- [Identify a repeated quote](../user-stories/20261219-disambiguate-a-quote.md)
- [Inspect an agent’s revision](../user-stories/20261219-inspect-an-agent-revision.md)
