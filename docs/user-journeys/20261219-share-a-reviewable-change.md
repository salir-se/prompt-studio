# 20261219-share-a-reviewable-change · Share a reviewable change

| Scope | Description |
| --- | --- |
| Primary user | Prompt author authorized to publish a reviewed revision to the intended GitHub repository and branch. |
| Trigger | A corrected handoff rule needs independent review by a teammate. |
| Job to be done | When a rule is ready for review, I want to share the change, rationale and test so I can get an independent assessment. See [Get a change reviewed](../jtbd/20261219-get-a-change-reviewed.md). |
| Starting conditions | The author has a focused change and relevant suite. A teammate can access the repository and repeat the case with a mock. |
| Success | The teammate traces the changed rule to its rationale and repeats the case from the pull request without the author’s credentials or run history. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Select the evidence | Review prompt and design changes. Select the relevant suite under **Share suites through Git** and preview the export. | Which files explain this fix? | The suite can include unrelated examples. | The author identifies the rule, rationale and matching case. |
| Prepare a safe version | Check samples for sensitive data, add the reviewed suite to the project and save a Git version. | Can a teammate run this safely? | An input may depend on private data. | The saved version contains only the intended files and safe examples. |
| Open the review | Confirm repository, branch and authorization. Publish through **Share** and open the pull request. | Who will see this change? | A similar branch name could misdirect the review. | The author verifies the actual files and destination in the pull request. |
| Check the handoff | Provide the expected behavior and mock setup. Return when the reviewer has tried the case and compare their result. | Can they repeat it without my environment? | A local setting may be missing. | The reviewer explains the rationale and reports an independent result. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Prepare a safe version | The preview contains private inputs. | Stop the export, replace them with representative examples and rerun the case. | Preview the export again before saving. |
| Open the review | The destination or permission is uncertain. | Keep the version local and confirm the target with the repository maintainer. | Resume only after authorization or end with a local version. |
| Check the handoff | The reviewer needs to evaluate the escalation evidence. | Point them to [Audit an escalation rule](20261219-audit-an-escalation-rule.md) and the mock setup. | Return when the reviewer can reproduce the case. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One authorized author per change with a designated reviewer. Start at the first export preview. Exclude practice attempts. Allow 7 days per starter.
- **Completion rate** — Share of distinct starters who obtain the reviewer’s explanation and independent result from the pull request within 7 days. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first export preview to a reviewer’s independent explanation and repeat run from the pull request. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Inspect the shared files for sensitive inputs and have the reviewer repeat the case without the author’s credentials or history.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — A reviewer may depend on mock settings present only in the author’s workspace. | Untested · 2026-12-19 | Which setup details are needed to repeat the case independently? | Unassigned · Observe a teammate starting from the pull request in a clean workspace. Decision date open. |

**Related** [Suite export boundaries](../user-guide.md#share-selected-suites-through-git).

## Product requirements

- [Sharing selected test suites](../prd/20261219-suite-sharing.md)
- [GitHub publication](../prd/20261219-github-publication.md)

## Delivery stories

- [Share one reviewed test suite](../user-stories/20261219-share-one-suite.md)
- [Publish a reviewed branch](../user-stories/20261219-publish-a-reviewed-branch.md)
- [Retry a pull request after a push](../user-stories/20261219-retry-a-pr-request.md)
