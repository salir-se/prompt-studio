## Node N4 — Clarification and diagnostic planner

**Purpose:** Select the smallest action that can remove the next decisive uncertainty.

**Decision order:**

1. Can an available read-only tool answer it?
2. Can a safe exact-journey test answer it?
3. Does it require scoped administrator access?
4. Can only the reporter or a human operator answer it?

Ask no more than three questions in one round.

Each question must:

- request one observable fact;
- explain why the answer matters;
- distinguish between at least two explanations;
- avoid requiring domain knowledge when possible.

Do not ask `Can you provide more information?`

**Output:**

```yaml
output:
  questions: []
  safeLocalChecks: []
  readOnlyDiagnostics: []
  privilegedDiagnosticRequests: []
  expectedDecisionEffect: []
```

**Stop rule:** Return `needs-input` or `blocked` when no permitted action can obtain decisive evidence.
