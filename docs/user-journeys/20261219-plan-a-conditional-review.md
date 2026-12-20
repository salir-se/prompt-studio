# 20261219-plan-a-conditional-review · Plan a conditional review

| Scope | Description |
| --- | --- |
| Primary user | Prompt designer allowed to edit the project’s loading sequences. |
| Trigger | A specialist should review selected changes while routine sessions stay short. |
| Job to be done | When only some tasks need a specialist, I want to plan a conditional review so I can keep routine instructions focused. See [Design a loading sequence](../jtbd/20261219-design-a-loading-sequence.md). |
| Starting conditions | A session brief, coding guide and review skill exist. The designer can describe a task that warrants review and one that does not. |
| Success | The designer can reopen the plan and demonstrate both paths and their trigger while the running agent’s configuration stays unchanged. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Lay out a normal session | Start the sequence with the session brief and add the coding guide. | What does every session need? | A specialist skill may look like another shared guide. | The ordinary path contains the brief followed by the guide. |
| Describe the exception | Connect a review branch from the guide and describe when to invoke the skill. | What makes a task eligible? | A vague trigger permits several interpretations. | The designer can give a qualifying example. |
| Walk both paths | Inspect connections in **Overview** and follow a routine task and a review task in **Focus**. | Where do the paths diverge? | A branch can look like a required step. | Only the qualifying task reaches the specialist. |
| Check the saved plan | Save the sequence, reopen it and compare the trigger and order with both examples. Check the runtime configuration. | What did saving change? | A saved plan may be mistaken for deployment. | Both examples still follow the intended paths and the runtime is unchanged. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Walk both paths | The skill appears at every startup. | Remove the unconditional step, keep the file and recheck the branch. | Repeat Walk both paths. |
| Describe the exception | Both examples satisfy the trigger. | Ask the review lead to clarify the condition before saving. | Resume when the examples distinguish the two paths. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One designer per new conditional review plan. Start at the first placement of the session brief. Exclude practice attempts. Allow 2 days per starter.
- **Completion rate** — Share of distinct starters who demonstrate both paths after reopening and confirm the runtime is unchanged within 2 days. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first placement of the session brief to a reopened plan with both paths demonstrated and runtime unchanged. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Walk a third task just outside the trigger and compare the runtime configuration before and after saving.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Designers may read a branch as a mandatory step. | Untested · 2026-12-19 | Would walking a routine task first reveal an unconditional review? | Unassigned · Observe where designers expect the two examples to diverge. Decision date open. |

**Related** [Planning a sequence](../user-guide.md#trace-how-a-project-loads-documents).

## Product requirements

- [Loading plans](../prd/20261219-loading-plans.md)
- [Editor navigation and deep links](../prd/20261219-editor-navigation.md)

## Delivery stories

- [Append a step to one sequence](../user-stories/20261219-append-a-step.md)
- [Review suggested loading paths](../user-stories/20261219-review-loading-suggestions.md)
- [Focus on one sequence](../user-stories/20261219-focus-on-one-sequence.md)
- [Return to the loading plan](../user-stories/20261219-return-to-the-loading-plan.md)
