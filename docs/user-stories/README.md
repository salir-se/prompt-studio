# User stories

**Perspective** · Delivery

## What incremental value should we deliver?

Each story describes one outcome an actor can use and gives concrete acceptance examples.
Follow the linked journey for the broader experience and the PRD for product scope.
A passing example provides evidence for that behavior only. See the
[record conventions](../README.md#how-to-add-a-record).

## Projects and loading

| Story | Incremental value | Status |
| --- | --- | --- |
| [Preview startup instructions](20261219-preview-startup-instructions.md) | Identify which guidance applies before starting a session. | Implemented |
| [Import a reviewed plan](20261219-import-a-reviewed-plan.md) | Copy the setup into a new project or a single instruction into the current project. | Implemented |
| [Reopen an existing project](20261219-reopen-a-project.md) | Resume the project I previously imported so I can extend the same plan. | Implemented |
| [Find the source of a document](20261219-find-a-source-file.md) | Identify the right source when several documents share a title. | Implemented |
| [Follow project order](20261219-follow-project-order.md) | Use the same document order as the agent working with me. | Implemented |
| [Append a step to one sequence](20261219-append-a-step.md) | Place a standalone document in one selected sequence so other paths stay intact. | Implemented |
| [Review suggested loading paths](20261219-review-loading-suggestions.md) | Choose which suggested paths to keep so the plan reflects my intended workflow. | Implemented |
| [Focus on one sequence](20261219-focus-on-one-sequence.md) | Inspect a single loading path without losing my place in the wider plan. | Implemented |
| [Record a delegated file effect](20261219-record-a-delegated-effect.md) | Trace a single skill across contexts so I know which agent should receive its body. | Implemented |
| [Choose between Git and disk edits](20261219-review-competing-edits.md) | Resolve divergent changes without losing the source versions. | Implemented |
| [Undo an applied refresh](20261219-undo-a-refresh.md) | Reverse a mistaken source decision without losing subsequent edits. | Implemented |
| [Adopt a newly committed skill](20261219-adopt-an-external-skill.md) | Bring a teammate’s new skill into my project without disturbing my plan. | Implemented |

## Prompt authoring

| Story | Incremental value | Status |
| --- | --- | --- |
| [Create a standalone prompt](20261219-create-a-standalone-prompt.md) | Write a new task without adding it to every session. | Implemented |
| [Edit a parent section](20261219-edit-a-parent-section.md) | Revise a section containing nested instructions without duplicating them. | Implemented |
| [Read a section in isolation](20261219-read-a-section-in-isolation.md) | Inspect a parent instruction without including its nested tasks. | Implemented |
| [Delegate a section edit](20261219-delegate-a-section-edit.md) | Ask an agent to update a single section while keeping unrelated wording intact. | Implemented |
| [Save a reasoning note](20261219-save-a-reasoning-note.md) | Explain why a passage matters without changing the model input. | Implemented |
| [Inspect section feedback](20261219-inspect-section-feedback.md) | Review a section’s rationale and pending requests before revising it. | Implemented |
| [Apply a workflow pattern](20261219-apply-a-workflow-pattern.md) | Preview a decision pattern before replacing my current workflow. | Implemented |
| [Edit a structured contract](20261224-edit-a-structured-contract.md) | Infer or import a schema, edit nested fields on the canvas and check examples. | Implemented |
| [Validate an output example](20261219-validate-an-output-example.md) | Test acceptable and unacceptable replies before relying on a structured response. | Implemented |
| [Resolve definition conflicts](20261219-resolve-definition-conflicts.md) | Review imports, edit local tool copies and keep MCP links intact. | Implemented |
| [Inspect sample substitution](20261219-inspect-sample-substitution.md) | Locate missing variable values before submitting a request. | Implemented |

## Agent collaboration and continuity

| Story | Incremental value | Status |
| --- | --- | --- |
| [Watch a connected agent edit](20261219-watch-an-agent-edit.md) | See the changes my agent makes without reopening the document. | Implemented |
| [Share an applied section question](20261219-share-an-applied-question.md) | Send the agent a question about a passage only when the question is ready. | Implemented |
| [Identify a repeated quote](20261219-disambiguate-a-quote.md) | Target the requested occurrence when the same wording appears twice. | Implemented |
| [Inspect an agent’s revision](20261219-inspect-an-agent-revision.md) | Compare the original wording with the edit before closing the discussion. | Implemented |
| [Assess an LLM answer without an edit](20261219-assess-an-llm-answer.md) | Challenge a recommendation before deciding whether the passage needs a rewrite. | Proposed |
| [Return to the loading plan](20261219-return-to-the-loading-plan.md) | Inspect a referenced document and return to the graph I was checking. | Implemented |
| [Protect a stale writing draft](20261219-protect-a-stale-draft.md) | Recover pending text while respecting a newer revision. | Implemented |
| [Recover an unfinished section comment](20261219-recover-a-section-comment.md) | Finish a private comment after a reload before sharing it. | Implemented |

## Verification and evaluation

| Story | Incremental value | Status |
| --- | --- | --- |
| [Decide on an agent’s proposed check](20261219-decide-on-a-check.md) | Approve the rule that will govern future edits. | Implemented |
| [Audit paragraph evidence](20261219-audit-paragraph-links.md) | Locate the exact source behind an apparent coverage gap. | Implemented |
| [Recognize stale review evidence](20261219-reject-stale-review-evidence.md) | Avoid relying on a model verdict about an earlier document. | Implemented |
| [Check a model connection](20261219-check-a-model-connection.md) | Diagnose the selected provider before running a project prompt. | Implemented |
| [Choose a mock or live response](20261219-choose-a-tool-response.md) | Simulate a lookup before deciding whether to call the real service. | Implemented |
| [Inspect the prompt behind a run](20261219-inspect-a-run.md) | See the exact draft used to generate an answer so I can investigate it later. | Implemented |
| [Save a regression case](20261219-save-a-regression-case.md) | Capture an input and expected fallback without running the model. | Implemented |
| [Run a regression suite](20261219-run-a-regression-suite.md) | Check a saved failure against the current prompt with a record of the result. | Implemented |
| [Compare a draft to a tagged version](20261219-compare-a-draft-to-a-tag.md) | See which cases improve or regress before I adopt a draft. | Implemented |
| [Interpret a judge error](20261219-interpret-a-judge-error.md) | Distinguish a failed assessment from a verdict on either prompt. | Implemented |

## Sharing and recovery

| Story | Incremental value | Status |
| --- | --- | --- |
| [Share one reviewed test suite](20261219-share-one-suite.md) | Let a teammate repeat selected tests without exposing my run setup. | Implemented |
| [Publish a reviewed branch](20261219-publish-a-reviewed-branch.md) | Give my team a review link without replacing the source branch. | Implemented |
| [Retry a pull request after a push](20261219-retry-a-pr-request.md) | Complete a partially published change without a second push. | Implemented |
| [Restore one document](20261219-restore-one-document.md) | Recover the last working prompt and its comments without reverting a teammate’s work. | Implemented |
