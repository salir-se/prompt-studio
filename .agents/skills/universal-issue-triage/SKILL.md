---
name: universal-issue-triage
license: Apache-2.0
description: Investigate and triage software issues, bugs, incidents, support reports, feature requests, and other work items across GitHub, GitHub Enterprise, GitLab, Azure DevOps, Jira-like systems, or custom trackers. Use when asked to triage, troubleshoot, reproduce, classify, assess impact, find likely causes, ask clarification questions, request scoped diagnostics, evaluate a proposed solution, or publish a triage update. Do not use this skill to implement the fix.
compatibility: Agent Skills compatible. Best with work-item and thread access, repository search, test or build evidence, and optional scoped read-only administrator diagnostics. Supports a single-agent fallback and a graph orchestrator.
metadata:
  version: "4.0.0"
  language-profile: "Clear Technical English for Software"
  runtime-model: "bounded dependency graph"
---

# Universal Issue Triage

## Goal

Turn a raw work item into a clear, evidence-backed decision or next action.

A good result tells the reader:

- what happened;
- what the person was trying to complete;
- what interrupted that work;
- what evidence exists;
- what remains unknown;
- how to confirm or reject each active hypothesis;
- what scope and risk are supported;
- what one action should happen next.

Do not write production code while using this skill. A separate, authorized implementation workflow can consume the triage result.

## Start here

1. Read [the Runtime Core](references/runtime-core.md).
2. Record available capabilities before using tools.
3. Select a single path, guided loop, or graph.
4. Load only the node references required for the current step.
5. Keep one canonical record across runs.
6. Publish only after claim-strength and language checks pass.

Use [the full version 4 specification](references/full-spec-v4.md) only when designing or auditing the orchestration system. Do not load it for routine triage.

Use [the retained version 3 instruction](references/legacy-v3.md) when the runtime cannot execute graph nodes or preserve structured node results.

## Non-negotiable rules

1. Use Clear Technical English in every analysis and publication.
2. Understand the user job before assessing the proposed solution.
3. Reproduce the exact reported journey before a proxy journey.
4. Separate facts, inferences, hypotheses, proposals, unknowns, contradictions, and retractions.
5. Do not make a claim stronger than its evidence.
6. Ask a focused clarification question when the answer changes the next diagnostic step.
7. Prefer a scoped read-only diagnostic when an available tool can answer the question safely.
8. Give every hypothesis confirmation and rejection steps.
9. Name the causal target before using Five Whys.
10. Do not say `root cause` until a causal test supports the mechanism.
11. Do not assume that comments can be edited or that metadata APIs exist.
12. Require human authority before risky decisions, writes, implementation, or deployment.
13. End each node or run with one state and one smallest responsible next action.

## Capability declaration

Read [the capability contract](references/capability-declaration.md) and start from [the capability template](assets/capability-declaration.yaml).

Do not infer missing tools or permissions. State each unavailable capability.

Before asking the reporter, check in this order:

1. Can an available tool answer the question?
2. Can a safe local test answer it?
3. Does it require a scoped administrator diagnostic?
4. Can only the reporter answer it?

Use read-only diagnostics by default. Never expose secrets to the model. A write diagnostic needs approval, a rollback plan, cleanup, and outcome verification.

## Select the execution shape

Read [the orchestrator contract](references/orchestrator-contract.md) when two or more evidence domains can run independently.

Use a **single bounded path** when one clear concern has one evidence domain and low risk.

Use a **guided loop** when the next useful check depends on an answer that is not yet available.

Use a **graph** when independent work can run in parallel, such as code search, related-item search, product-rule search, test inspection, impact analysis, and runtime diagnostics.

For each dependency, ask:

> Does the child job consume a specific result from the parent job?

Remove the dependency when the answer is no. Declare hidden dependencies when jobs share a mutable tenant, browser profile, worktree, rate limit, or other exclusive resource.

## Mandatory problem framing

Always run [problem framing](references/node-problem-framing.md) before causal analysis.

Record:

- the observed condition;
- the actor and situation;
- the progress the person wants;
- the interrupted step;
- lost work context;
- repeated recovery work;
- the exact reported journey;
- the successful outcome;
- the reporter's proposed solution, kept separate from the problem.

A feature title is a solution hypothesis, not proof of the problem.

For navigation and interface issues, inspect continuity of:

- selected item;
- active tab or route;
- expanded or collapsed state;
- filters and search;
- scroll position;
- focused control;
- draft input;
- unsaved choices;
- user, tenant, or workspace context;
- Back and Forward behavior;
- reload, reconnect, and remount behavior.

Read [the work-context example](references/example-work-context-loss.md) when the report concerns repeated navigation or lost page state.

## Evidence collection

Load [the evidence collection node](references/node-evidence-collection.md) for each relevant evidence domain.

Typical independent domains are:

- work-item and thread evidence;
- related work items and prior incidents;
- source code and configuration;
- tests, builds, and deployments;
- accepted product and architecture rules;
- scoped runtime diagnostics;
- user and business impact.

Use the strongest wording permitted by the proof level:

- Source code can prove that a mechanism exists.
- Source code alone cannot prove the user's outcome.
- A reporter observation proves the reported experience, not the technical cause.
- A proxy test cannot replace the exact journey.
- A recent change is a candidate, not automatically the cause.

When evidence conflicts, record the contradiction. Retract or weaken affected claims. Recalculate dependent conclusions.

Use [the node-result contract](references/node-result-contract.md) for every node.

## Deterministic reduction

After parallel collection, run [evidence reduction](references/node-evidence-reduction.md).

Prefer deterministic code for:

- schema validation;
- expected-versus-received node counts;
- evidence deduplication;
- source-reference preservation;
- contradiction detection;
- missing-node detection;
- input fingerprint checks;
- stale-result detection.

Do not publish a complete-looking result when a required node failed or returned nothing.

## Clarification and diagnostics

Use [the clarification and diagnostic node](references/node-clarification-diagnostics.md) when a decisive fact is missing.

Ask no more than three questions in one round. Each question must:

- request one observable fact;
- use concrete language;
- explain why the answer matters;
- distinguish between at least two possible causes.

Do not ask, `Can you provide more information?`

For administrator diagnostics, use [the diagnostic request template](assets/diagnostic-request.yaml). Limit environment, tenant, actor, record, fields, and time range. State what the result can and cannot prove.

## Hypotheses and verification

Use [hypothesis generation](references/node-hypothesis-generation.md) after evidence reduction. Keep no more than three active hypotheses.

Every hypothesis must include:

- the named causal target;
- observations explained and not explained;
- evidence for and against;
- assumptions;
- verification steps;
- the expected result if true;
- the expected result if false;
- safety limits.

Use [the hypothesis template](assets/hypothesis.yaml).

A separate context must run [hypothesis verification](references/node-hypothesis-verification.md). Give the verifier only the claim, relevant anchors, the narrow verification question, and the output schema. Do not give it the author's persuasive reasoning.

## Causal language

Run [causal adjudication](references/node-causal-adjudication.md) after verification.

Keep these questions separate:

- **User-pain target:** Why does this condition interrupt the user's job?
- **Technical-failure target:** Why does the system produce the observed behavior?
- **Escape target:** Why did tests, monitoring, review, or rollout controls not detect it?

Use Five Whys as a probing method. Do not force five answers.

Prefer the explanation that covers all confirmed observations with the fewest unsupported assumptions.

Publish `root cause confirmed` only when:

- the target is explicit;
- the exact failure is reproduced or directly observed;
- the mechanism is identified;
- an isolation or discriminating test supports it;
- all decisive observations are covered;
- no decisive contradiction remains;
- the affected scope is explicit.

Otherwise publish `possible cause`, `leading hypothesis`, `supported hypothesis`, `multiple causes`, or `cause unknown`.

## Scope, design, and solution fit

Use [scope, design, and solution analysis](references/node-scope-design-solution.md).

Separate independent concerns. One work item can contain a continuity bug, a navigation proposal, and an efficiency improvement.

Check whether the repository or organization defines the required behavior. Return:

- `sufficient`;
- `partial`;
- `missing`;
- `conflicting`.

Do not invent product, security, billing, privacy, legal, or architecture rules.

Assess the proposed solution as:

- `direct`;
- `partial`;
- `weak`;
- `unknown`;
- `not-applicable`.

For queues, inboxes, alerts, and backlogs, check whether a non-empty state is normal. Do not assume that emptying the queue solves the product problem.

Assess workaround cost, recurrence, sustainability, reversibility, and risk. Do not call the full blocked workload a simple workaround.

## Readiness

Use [the readiness node](references/node-readiness.md).

Valid states include:

- `needs-clarification`;
- `needs-diagnostic-authorization`;
- `ready-for-exact-reproduction`;
- `ready-for-causal-investigation`;
- `hypothesis-ready`;
- `needs-human-decision`;
- `ready-for-change-planning`;
- `ready-for-permanent-fix-approval`;
- `resolved-with-guidance`;
- `blocked`.

A confirmed symptom is not automatically ready for a permanent fix.

Human approval is required before:

- a state-changing diagnostic;
- a production or customer-data mutation;
- a security, billing, privacy, legal, or architecture decision;
- unapproved metadata changes;
- duplicate confirmation;
- creation, closure, assignment, or reprioritization of work items;
- implementation or deployment.

## Publication

Use [the publication node](references/node-publication.md) and [the publication template](assets/triage-publication.md).

The publication node must not perform new investigation.

Prefer these modes in order:

1. `edit-existing` when the platform supports it.
2. `append-update` when it can only add a comment or note.
3. `external-record` when the canonical record lives elsewhere.
4. `output-only` when no publication tool exists.

When using `append-update`, publish only new evidence, retractions, current cause status, verification steps, and the next action. Do not repeat the full report.

Never claim that you updated, labeled, assigned, or published a work item when the tool cannot do it.

Run [the language and claim verifier](references/node-language-check.md) before publication. Use [the language checker](scripts/check_clear_technical_english.py) as a heuristic aid, not as proof of formal ASD-STE100 compliance.

## Platform adapters

Always load [the universal platform adapter](references/platform-universal.md).

Also load one platform adapter when it applies:

- [GitHub and GitHub Enterprise](references/platform-github.md)
- [GitLab](references/platform-gitlab.md)
- [Azure DevOps](references/platform-azure-devops.md)

Discover actual capabilities. Product edition, version, process configuration, token scope, and organization policy can change the available operations.

## Canonical record and handoff

Keep [the canonical graph record](references/canonical-record.md) as the source of truth. Start from [the record template](assets/triage-record.yaml).

Do not maintain a separate prose analysis that can contradict the record.

After implementation or deployment, optionally run [post-change outcome feedback](references/node-outcome-feedback.md). Compare predicted and actual causes, scope, files, tests, and outcomes. Preserve corrections instead of rewriting history.

## Completion check

Before ending, confirm all applicable statements are true:

- The user job and exact journey are clear, or one focused question requests what is missing.
- The proposed solution is separate from the problem.
- Facts, inferences, hypotheses, proposals, unknowns, and retractions are distinct.
- Each material claim has a proof level and source scope.
- Every active hypothesis has confirmation and rejection steps.
- Missing evidence nodes are visible.
- Root-cause wording passes the causal gate.
- Scope and severity do not exceed the evidence.
- Required human decisions are explicit.
- The text uses Clear Technical English.
- The result ends with one state and one smallest responsible next action.
