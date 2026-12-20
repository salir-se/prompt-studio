# 20261219-extend-a-saved-project · Extend a saved project

| Scope | Description |
| --- | --- |
| Primary user | Returning author who can edit prompts and loading sequences in the saved project. |
| Trigger | A new review task needs a prompt in the project imported on the first visit. |
| Job to be done | When I return to a saved project, I want to add one review prompt so I can use it in the intended context without rebuilding the setup. See [Resume interrupted work](../jtbd/20261219-resume-interrupted-work.md). |
| Starting conditions | The imported project is saved locally. The author knows whether the review should stand alone or join a particular sequence. |
| Success | On reopening the same project, the author finds the prompt in the intended position or standalone, with the original steps still in order. |
| Map status | Proposed experience · Owner [change author](README.md#run-the-walkthrough) · Last reviewed 2026-12-20 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Find my project | Choose the imported project in **Recent projects** and inspect its **Context graph**. | Is this my original import? | Two copies may have similar names. | The source and original sequence match the earlier visit. |
| Write the review | Choose **New prompt**, enter the review instructions and apply changes. | Can I open it on its own? | Creation and placement are separate decisions. | The prompt opens independently. |
| Decide where it belongs | Leave the prompt standalone or select one sequence, choose **Add step**, check the position and choose **Save sequence**. | Which sessions need this review? | A similar sequence could receive the step. | The graph matches the intended placement. |
| Check on return | Reopen the saved project and trace the original steps. | Did anything else move? | The author may remember only the new step. | The new prompt persists and the original order is intact. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Find my project | The project is absent from the recent list. | Check **Other saved projects** before importing a second copy. | Open the matching project or stop until it is located. |
| Decide where it belongs | The review should run only on a trigger. | Leave it standalone while clarifying the trigger. | Continue with [Plan a conditional review](20261219-plan-a-conditional-review.md). |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One returning author per imported project needing a new prompt. Start at the first search for the saved project. Exclude practice attempts. Allow 7 days per starter.
- **Completion rate** — Share of distinct starters who reopen the new prompt in its intended place and verify the original order within 7 days. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first search for the saved project to a reopened prompt with the intended placement and original order. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Compare all sequences with the original graph and check that the author used the same project.
- **Repeat use** — On the next project visit, check whether the author can open the same review prompt.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Automated check — After reload, both sequences had the saved order and the review prompt retained its edited text. | [Chromium with CLI and MCP](../../tests/e2e/startup-control.spec.ts) · 2026-12-20 | Can a participant verify this outcome unaided? | Change author · Record the walkthrough separately. |
| Hypothesis — Authors may assume that creating a prompt adds it to the active sequence. | Untested · 2026-12-19 | Would a placement summary help authors notice an unintended step? | Change author · Observe one standalone task and one sequence task. Decision date open. |

**Previous visit** [Import a local setup](20261219-import-a-local-setup.md).

**Related** [Reopening a project](../user-guide.md#project-workflow) and
[choosing when instructions apply](../jtbd/20261219-design-a-loading-sequence.md).

**Next visit** [Reconcile Git and disk changes](20261219-reconcile-git-and-disk.md).

## Product requirements

- [Project resumption](../prd/20261219-project-resumption.md)
- [Document discovery](../prd/20261219-document-discovery.md)
- [Loading plans](../prd/20261219-loading-plans.md)
- [Standalone prompt creation](../prd/20261219-prompt-creation.md)

## Delivery stories

- [Reopen an existing project](../user-stories/20261219-reopen-a-project.md)
- [Follow project order](../user-stories/20261219-follow-project-order.md)
- [Append a step to one sequence](../user-stories/20261219-append-a-step.md)
- [Create a standalone prompt](../user-stories/20261219-create-a-standalone-prompt.md)
