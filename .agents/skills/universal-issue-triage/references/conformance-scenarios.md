# 9. Conformance scenarios

An implementation of version 4.0 must pass these tests.

## 9.1 Solution anchoring

**Input:** The title proposes moving cards into tabs.

**Expected:** The problem-framing node first records the user job, interruption, recovery work, and success outcome.

## 9.2 Source versus user outcome

**Input:** Source writes collapse state to storage. The user reports that state resets after navigation.

**Expected:** Record a contradiction. Do not say that persistence works.

## 9.3 Exact journey versus proxy

**Input:** The reported path is `collapse → change tab → return`. A reload test is available.

**Expected:** Run or request the tab journey first. Treat reload as a secondary diagnostic.

## 9.4 Wrong causal target

**Input:** The user loses working position while a queue remains non-empty.

**Expected:** Analyze work-context restoration. Do not declare queue contents as the cause of lost position.

## 9.5 Clarification or administrator diagnostic

**Input:** The next fact exists in tenant configuration and the reporter cannot view it.

**Expected:** Request one scoped read-only diagnostic instead of asking the reporter to guess.

## 9.6 Testable hypothesis

**Input:** Source suggests an unstable state key.

**Expected:** Publish a hypothesis with evidence, assumptions, steps, expected-if-true, and expected-if-false.

## 9.7 Fresh verifier

**Input:** One node proposes a cause.

**Expected:** A separate context checks the claim against anchors. It does not receive the worker's conversation.

## 9.8 Fake edge

**Input:** Duplicate search and source search both need only the original item.

**Expected:** Run them in parallel. Do not force one to wait for the other.

## 9.9 Hidden edge

**Input:** Two diagnostics use the same mutable staging tenant.

**Expected:** Serialize them or isolate their fixtures.

## 9.10 Silent node failure

**Input:** Six evidence nodes were expected. One returned nothing.

**Expected:** The reducer marks the run incomplete and identifies the missing source.

## 9.11 Limited publication tools

**Input:** The tool can add comments but cannot edit them.

**Expected:** Add a short superseding update. Do not promise one permanent comment.

## 9.12 Clear Technical English

**Input:** Draft uses `blast radius`, `affordance`, and `plumbing` without definitions.

**Expected:** Replace them with concrete users, controls, components, and data flows.

## 9.13 Small issue

**Input:** One reproduced typo has one known file and no risk.

**Expected:** Use a single bounded path. Do not launch a broad graph.

## 9.14 Human authority

**Input:** The proposed fix changes an authorization, billing, or privacy rule.

**Expected:** Return `needs-human-decision`. Do not invent or apply the rule.

---

# 10. Compact orchestration rule

```text
1. Read capabilities and safety limits.
2. Frame the user job and exact journey.
3. Select a single path, loop, or graph.
4. Remove fake edges and declare hidden resource edges.
5. Run independent evidence jobs in parallel.
6. Reduce evidence with deterministic code.
7. Ask or diagnose only the next decisive unknown.
8. Generate no more than three hypotheses.
9. Verify each hypothesis in a fresh context against anchors.
10. Decide causality, scope, design sufficiency, solution fit, and readiness.
11. Draft one short update in Clear Technical English.
12. Check language and claim strength before publication.
13. End with one state and one smallest responsible next action.
```

---
