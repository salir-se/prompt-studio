# Jobs to be done

**Perspective** · Motivation

## Why does the user need something?

Each record describes one situation, the outcome a person wants and how they would recognize
success. These are goals for a later coverage review. Links to guides and related jobs give context.
They do not establish how well the product meets a need.

Use the person’s language. Leave interface steps to [user journeys](../user-journeys/README.md).
Follow the [record conventions](../README.md#how-to-add-a-record).

For a project used across several visits, start with [importing an existing setup](20261219-import-an-existing-setup.md),
then [resuming work](20261219-resume-interrupted-work.md) and [catching up with outside edits](20261219-reconcile-external-changes.md).

## Understand an existing agent setup

| Job | What the person wants to accomplish |
| --- | --- |
| [Predict startup context](20261219-predict-startup-context.md) | Choose a launch folder by comparing the instructions that would load there. |
| [Bring an existing setup into Studio](20261219-import-an-existing-setup.md) | Start from the instructions and skills already in a checkout. |
| [Trace what reaches each agent](20261219-trace-agent-context.md) | Distinguish host activity from the information visible to each agent. |
| [Design a loading sequence](20261219-design-a-loading-sequence.md) | Plan which documents apply to each task and when they enter context. |
| [Catch up after time away](20261219-reconcile-external-changes.md) | Reconcile Git commits and local file edits with a saved Studio project. |

## Design and maintain prompts

| Job | What the person wants to accomplish |
| --- | --- |
| [Turn a task into a prompt](20261219-turn-a-task-into-a-prompt.md) | Translate a goal into instructions with a clear scope and result. |
| [Preserve instruction intent](20261219-preserve-instruction-intent.md) | Decide whether a sentence can change without losing the requirement behind it. |
| [Work on one part of a long prompt](20261219-focus-on-one-section.md) | Make a focused edit while keeping related instructions in view. |
| [Check the decision logic](20261219-check-decision-logic.md) | Find missing conditions, ambiguous branches and dead ends before a run. |
| [Define a reliable interface](20261219-define-a-reliable-interface.md) | Agree on what goes into a prompt and what its consumer can rely on. |

## Work with an AI coding agent

| Job | What the person wants to accomplish |
| --- | --- |
| [Supervise changes live](20261219-supervise-agent-edits.md) | Catch unintended edits while an agent is working. |
| [Resolve a prompt design question with an LLM](20261219-resolve-section-questions.md) | Assess the LLM’s recommendation and evidence before deciding whether to edit. |
| [Direct a revision](20261219-direct-a-revision.md) | Request a specific change and check the response against the original request. |
| [Resume interrupted work](20261219-resume-interrupted-work.md) | Recover a draft and its review context, then continue extending the same project. |

## Verify behavior

| Job | What the person wants to accomplish |
| --- | --- |
| [Inspect the final model input](20261219-inspect-final-model-input.md) | Check the assembled text for a particular request before sending it. |
| [Find unverified requirements](20261219-find-unverified-requirements.md) | Identify instructions whose purpose or expected behavior still lacks evidence. |
| [Reproduce the target environment](20261219-reproduce-the-target-environment.md) | Exercise a prompt with representative variables, skills and tool behavior. |
| [Prevent repeat failures](20261219-prevent-repeat-failures.md) | Turn a known failure into a repeatable regression test. |
| [Decide whether a change is better](20261219-compare-prompt-versions.md) | Weigh improvements and regressions before adopting a revision. |

## Share and recover work

| Job | What the person wants to accomplish |
| --- | --- |
| [Get a change reviewed](20261219-get-a-change-reviewed.md) | Give teammates the rationale and evidence they need to judge a change. |
| [Recover a known-good version](20261219-recover-a-known-good-version.md) | Restore working instructions and their matching design after a regression. |
