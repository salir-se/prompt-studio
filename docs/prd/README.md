# Product requirements documents

**Perspective** · Product

## What should we build and why?

Each PRD explains one user problem, the capability it calls for, observable success criteria
and boundaries. Follow its stories for the individual increments and tests. The implementation
links show where the current behavior comes from. **Proposed** records describe product intent
that still needs an implementation. See the [record conventions](../README.md#how-to-add-a-record).

## Projects and loading

| Capability | Product goal | Status |
| --- | --- | --- |
| [Claude Code startup preview](20261219-claude-code-startup-preview.md) | Predict the instructions and triggers associated with a launch folder. | Implemented |
| [Import a Claude Code setup](20261219-startup-import.md) | Import a reviewed setup or add one instruction to the open project. | Implemented |
| [Project resumption](20261219-project-resumption.md) | Reopen the intended project without replacing pending work. | Implemented |
| [Document discovery](20261219-document-discovery.md) | Find prompts and skills by project grouping or source path. | Implemented |
| [Loading plans](20261219-loading-plans.md) | Order documents and connect conditional paths without running the plan. | Implemented |
| [File effects in context](20261219-context-effects.md) | Describe what a file contributes to the host, parent or delegated agent. | Implemented |
| [Source reconciliation](20261219-source-refresh.md) | Review and apply external edits while preserving Studio work. | Implemented |

## Prompt authoring

| Capability | Product goal | Status |
| --- | --- | --- |
| [Standalone prompt creation](20261219-prompt-creation.md) | Create a named document independently of the loading plan. | Implemented |
| [Section editing](20261219-section-editing.md) | Change one part of a prompt without damaging adjacent content. | Implemented |
| [Reasoning notes](20261219-reasoning-notes.md) | Preserve rationale without adding it to normal model input. | Implemented |
| [Section feedback previews](20261219-section-feedback.md) | Place notes and review comments beside the passage being inspected. | Implemented |
| [Workflow design](20261219-workflow-design.md) | Specify how a prompt or section handles decisions and exits. | Implemented |
| [Structured prompt contracts](20261219-structured-contracts.md) | Infer, import and export schemas. Edit contracts on a canvas with live example checks. | Implemented |
| [Project definitions](20261219-shared-definitions.md) | Reuse variables, edit local tool schemas and resolve MCP conflicts. | Implemented |
| [Final prompt preview](20261219-final-prompt-preview.md) | Inspect canonical Markdown and sample substitutions before a run. | Implemented |

## Agent collaboration and continuity

| Capability | Product goal | Status |
| --- | --- | --- |
| [Live editor control](20261219-live-editor-control.md) | Operate the intended open editor through CLI or MCP. | Implemented |
| [Passage review comments](20261219-review-comments.md) | Share a specific question or request with a connected agent. | Implemented |
| [Agent change reports](20261219-review-change-reports.md) | Show what changed in response to a passage review. | Implemented |
| [Reasoned answers to section questions](20261219-reasoned-section-answers.md) | Keep an LLM’s recommendation with the question even when no edit is needed. | Proposed |
| [Editor navigation and deep links](20261219-editor-navigation.md) | Return to a saved context without disclosing draft text. | Implemented |
| [Private draft recovery](20261219-draft-recovery.md) | Recover interrupted editing without overwriting newer saved content. | Implemented |

## Verification and evaluation

| Capability | Product goal | Status |
| --- | --- | --- |
| [Review of proposed checks](20261219-verification-proposals.md) | Keep authors in control of which checks become requirements. | Implemented |
| [Paragraph coverage](20261219-paragraph-coverage.md) | Trace a passage to its rationale, criterion and literal checks. | Implemented |
| [AI review of a saved prompt](20261219-saved-profile-review.md) | Tie semantic findings to the revision sent for review. | Implemented |
| [Model connection testing](20261219-provider-connection.md) | Check a selected model connection without exposing stored credentials. | Implemented |
| [Tool execution bindings](20261219-tool-bindings.md) | Choose simulated or live execution for a specific MCP tool. | Implemented |
| [Single prompt runs](20261219-single-runs.md) | Keep the submitted draft and selected context with the result. | Implemented |
| [Regression suite authoring](20261219-regression-suites.md) | Keep repeatable inputs, expectations and checks together. | Implemented |
| [Suite execution](20261219-suite-execution.md) | Run saved cases and preserve evidence for each result. | Implemented |
| [Prompt version comparison](20261219-version-comparison.md) | Compare a Git baseline and candidate on the same cases. | Implemented |

## Sharing and recovery

| Capability | Product goal | Status |
| --- | --- | --- |
| [Sharing selected test suites](20261219-suite-sharing.md) | Transfer reviewed cases through Git while keeping run details local. | Implemented |
| [GitHub publication](20261219-github-publication.md) | Publish a reviewed revision to a new branch and recover a failed PR request. | Implemented |
| [Document restoration](20261219-document-restoration.md) | Recover a saved document and its design while retaining later history. | Implemented |
