# User journeys

**Perspective** · Experience

## How does the user achieve their goal?

Start with the situation you want to explore. Each map follows one person from a trigger to a
visible outcome. Read down the phases to follow their actions, including time away from Studio.
Use the detours to see where they can recover, hand work to someone else or stop.

**Proposed** maps describe experiences to explore in a walkthrough. **Implemented** marks the two
current experiences with linked acceptance stories and browser tests. The tests cover specific
behaviors. User questions and friction remain hypotheses, and the measures are proposals.

The date and slug in a map's heading match its filename. The review date records the last
editorial review. Owners and decision dates remain open until assigned.
A job can have several paths. See the [jobs index](../jtbd/README.md) for the desired outcomes
and the [record conventions](../README.md#how-to-add-a-record) for adding another path.

## Three visits to the same project

1. **First visit** · [Import a local setup](20261219-import-a-local-setup.md) from an existing checkout.
2. **Next visit** · [Extend a saved project](20261219-extend-a-saved-project.md) with a new prompt.
3. **After a break** · [Reconcile Git and disk changes](20261219-reconcile-git-and-disk.md) with the saved copy.

### Run the walkthrough

The author of a change affecting these visits owns the follow-up. A reviewer observes a participant
using a disposable checkout. Record the revision, date and observer in the linked issue. Use the
same Studio project across all visits. Give the participant a goal and record any hints separately.

1. Provide a Git checkout with `CLAUDE.md`, `CLAUDE.local.md` and a review skill. Ask the participant
   to edit a copy of the skill and explain which files remain private. Compare the source before
   and after reopening.
2. Ask them to add a review step and keep another task independent. Reopen the project. Compare the
   saved sequence and prompt text with their stated intent.
3. Commit a change to the original instructions, then edit the file again without committing.
   Ask them to choose a version and explain the choice. Compare the reopened text, saved plan,
   commit and working file with the expected results.

For each visit, record the starting state, elapsed time, success or stopping point, help given and
unexpected behavior. Keep participant details and source text private. Use each map’s observation
window before reporting rates. Add a dated result, decision and follow-up owner to **Evidence and
decisions**. If the result contradicts a hypothesis, update the affected requirement and story.

Run `bun run test:e2e -- startup-control.spec.ts claude-startup.spec.ts` for the automated checks.
A browser test can confirm saved state. Only participant observations can answer the questions
about understanding and independent completion.

## Understand an existing agent setup

| Journey | What happens | Status |
| --- | --- | --- |
| [Inspect a launch folder](20261219-inspect-a-launch-folder.md) | Compare root and nested instructions before choosing where to start. | Implemented |
| [Import a local setup](20261219-import-a-local-setup.md) | Turn a checkout into a working project and verify its source paths. | Proposed |
| [Extend a saved project](20261219-extend-a-saved-project.md) | Add a standalone prompt, then decide which sequence should use it. | Proposed |
| [Reconcile Git and disk changes](20261219-reconcile-git-and-disk.md) | Review competing edits after a break while protecting the saved design. | Proposed |
| [Trace a delegated review](20261219-trace-a-delegated-review.md) | Follow a skill from discovery to a reviewer and back to the caller. | Proposed |
| [Plan a conditional review](20261219-plan-a-conditional-review.md) | Keep a specialist review off the normal path until a trigger occurs. | Proposed |

## Design and maintain prompts

| Journey | What happens | Status |
| --- | --- | --- |
| [Draft a triage prompt](20261219-draft-a-triage-prompt.md) | Turn a support request into a bounded task with an example result. | Proposed |
| [Revisit a saved reason](20261219-revisit-a-saved-reason.md) | Recover the rationale behind a sentence after reopening the project. | Implemented |
| [Revise one section](20261219-revise-one-section.md) | Tighten a word limit and check the affected examples. | Proposed |
| [Walk an order lookup](20261219-walk-an-order-lookup.md) | Trace each decision to an allowed response or handoff. | Proposed |
| [Verify a tracking contract](20261219-verify-a-tracking-contract.md) | Check how a downstream consumer receives an unknown tracking number. | Proposed |

## Work with an AI coding agent

| Journey | What happens | Status |
| --- | --- | --- |
| [Supervise an agent edit](20261219-supervise-an-agent-edit.md) | Follow a delegated change and intercept edits outside the agreed scope. | Proposed |
| [Question a tracking rule](20261219-question-a-tracking-rule.md) | Get a supported answer to a section question even if the wording stays unchanged. | Proposed |
| [Request a targeted revision](20261219-request-a-targeted-revision.md) | Verify an agent’s edit against the request on the exact passage. | Proposed |
| [Resume an interrupted draft](20261219-resume-an-interrupted-draft.md) | Recover unsaved work after a reload and reconcile a newer revision. | Proposed |

## Verify behavior

| Journey | What happens | Status |
| --- | --- | --- |
| [Preview a customer message](20261219-preview-a-customer-message.md) | Trace a sample variable through the assembled model input. | Proposed |
| [Audit an escalation rule](20261219-audit-an-escalation-rule.md) | Find the evidence still needed to verify a required handoff. | Proposed |
| [Simulate a tool timeout](20261219-simulate-a-tool-timeout.md) | Recreate a failure with controlled inputs and a simulated service response. | Proposed |
| [Save a timeout regression](20261219-save-a-timeout-regression.md) | Keep an invented delivery date from slipping through a later edit. | Proposed |
| [Compare a rewrite](20261219-compare-a-rewrite.md) | Decide whether a better normal response justifies a new edge-case failure. | Proposed |

## Share and recover work

| Journey | What happens | Status |
| --- | --- | --- |
| [Share a reviewable change](20261219-share-a-reviewable-change.md) | Give a teammate the changed instructions, rationale and a repeatable test. | Proposed |
| [Restore a working prompt](20261219-restore-a-working-prompt.md) | Recover a prior document and its design while preserving later history. | Proposed |
