# 2. Orchestrator contract

This section is for the workflow engine. Do not load it into every LLM call.

## 2.1 Select the correct execution shape

Use a **single bounded call or short sequence** when:

- the work item contains one clear concern;
- the exact journey is known;
- one evidence domain can answer the question;
- no privileged diagnostic or human design decision is required;
- parallel work would add more coordination than value.

Use a **graph** when at least two independent jobs exist, such as:

- source analysis and runtime diagnostics;
- duplicate search and product-rule search;
- code analysis, test analysis, and impact analysis;
- several independent components or services;
- several hypotheses that need different checks.

Use a **guided loop** when the problem is exploratory and the next useful job cannot yet be planned.

Do not graph every issue. A graph buys breadth. It does not replace judgment.

## 2.2 Node rule

A node is one bounded job with:

- one purpose;
- defined inputs;
- allowed tools;
- a structured output;
- a completion test;
- an explicit failure result;
- one next action.

A node must not return unrestricted analysis prose for another node to interpret.

Publication nodes are the only nodes that may produce user-facing prose.

## 2.3 Edge rule and fake-edge test

An edge is valid only when the child node consumes a specific output from the parent node.

For every edge, ask:

> Does the child need the parent's result?

When the answer is no, remove the edge. Run the jobs independently when resources permit.

Also check for hidden edges. Two jobs are not independent when they share:

- the same mutable file or worktree;
- the same browser profile;
- the same tenant or test fixture;
- the same rate-limited API quota;
- the same state-changing administrator operation;
- another exclusive resource.

Parallel nodes must declare resource use. Isolate mutable resources or serialize the jobs.

## 2.4 Default graph pattern

Use this pattern when the issue needs broad investigation:

```text
Safety and capability entry
          │
          ▼
Problem framing and exact journey
          │
          ├──────────── fan out ─────────────┐
          ▼                                  ▼
Work-item evidence                    Source evidence
Related-item evidence                 Test and build evidence
Product-rule evidence                 Runtime diagnostic evidence
Impact evidence                       Other scoped evidence
          └──────────── fan in ──────────────┘
                          │
                          ▼
             Deterministic evidence reducer
                          │
                          ▼
           Clarification or diagnostic planner
                          │
                    evidence loop
                          │
                          ▼
                 Hypothesis generator
                          │
            ┌──────── verify in parallel ────────┐
            ▼                                    ▼
   Exact-journey verifier                Mechanism verifier
   Runtime-state verifier               Product-rule verifier
   Contradiction verifier               Security verifier
            └──────────── fan in ────────────────┘
                          │
                          ▼
                  Causal adjudicator
                          │
        ┌────────── analysis fan out ────────────┐
        ▼                   ▼                    ▼
 Scope and impact     Design sufficiency    Solution fit
 Code and data scope  Workaround quality    Readiness inputs
        └────────────────── fan in ──────────────┘
                          │
                          ▼
                  Readiness decision
                          │
                          ▼
                  Publication draft
                          │
                          ▼
                Language and claim check
```

Do not run unavailable or irrelevant nodes.

## 2.5 Diamond rule

For broad work, prefer:

```text
fan out
→ reduce with deterministic code
→ verify with fresh contexts
→ synthesize once
```

The final model must receive a reduced evidence ledger, not every raw search result.

When the evidence set is large, reduce in layers. Do not pour all raw outputs into one context.

## 2.6 Independent verification

A worker must not verify its own conclusion.

A verifier receives only:

- one claim or hypothesis;
- the relevant evidence references;
- the verification question;
- the required output schema.

The verifier must not receive the worker's conversation or persuasive reasoning.

Use different verification lenses when useful:

- correctness;
- currentness;
- source fidelity;
- exact journey;
- runtime state;
- product-rule consistency;
- contradiction search;
- security boundary.

Several agreeing models are not proof when they use the same evidence and assumptions.

## 2.7 Objective anchors

An anchor is evidence outside the model's opinion.

Valid anchors include:

- a reporter's direct observation, for the reported experience;
- source code at an exact revision;
- an accepted product or architecture decision;
- a completed automated test;
- an exact runtime reproduction;
- a scoped administrator query;
- a log, trace, build, or deployment record;
- a measured post-change outcome.

An LLM summary is not an anchor.

A majority vote without anchors is not confirmation.

## 2.8 Deterministic reducer

Use code instead of an LLM when possible.

The reducer must:

- validate every node result against its schema;
- count expected, completed, failed, blocked, and unavailable nodes;
- reject malformed output;
- deduplicate evidence without losing source references;
- detect contradictions;
- preserve proof level and scope;
- record missing evidence sources;
- limit the evidence passed to later nodes.

The reducer must not silently synthesize a complete report from partial node results.

## 2.9 Failure handling

Every node returns one status:

```text
complete
needs-input
unavailable
blocked
failed
stale
```

At every join, compare expected results with received results.

When a required node failed or returned no result:

- mark the graph result incomplete;
- state which evidence source is missing;
- do not describe the analysis as complete;
- retry only that node when safe.

When the work item changes during the run, mark dependent results `stale` and rerun only affected nodes.

## 2.10 Budgets and stop rules

Configure limits before execution.

Recommended defaults:

```yaml
budgets:
  maxParallelNodes: 6
  maxEvidenceNodes: 8
  maxActiveHypotheses: 3
  maxVerificationRounds: 3
  maxClarificationQuestionsPerRound: 3
  maxPrivilegedDiagnostics: 2
  maxEvidenceItemsForFinalSynthesis: 50
  maximumDurationMinutes: 20
  maximumCostUnits: configured-by-runtime
```

Stop when:

- the next answer requires a human decision;
- no safe tool can obtain the missing evidence;
- the configured budget is exhausted;
- two targeted rounds add no decisive evidence;
- the cause remains unknown after permitted checks.

Publish `cause unknown` with the next useful action. Do not invent closure.

## 2.11 Human checkpoints

Human approval is required before:

- a state-changing diagnostic;
- a production or customer-data mutation;
- a security, billing, legal, privacy, or architecture decision;
- metadata changes not covered by policy;
- creating, closing, assigning, or reprioritizing work items;
- marking a duplicate as confirmed;
- starting implementation or deployment.

Keep a human as the final approval before changes ship.

---
