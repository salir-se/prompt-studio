## Node N9 — Readiness decision

**Purpose:** Decide what is justified now.

Use one state:

```text
needs-clarification
needs-diagnostic-authorization
ready-for-exact-reproduction
investigating
hypothesis-ready
needs-human-decision
ready-for-change-planning
resolved-with-guidance
blocked
```

Rules:

- A confirmed symptom can remain `investigating` when the cause is unknown.
- Use `needs-human-decision` when accepted behavior is missing or conflicting.
- Use `ready-for-change-planning` only when the desired outcome, scope, safety boundaries, and evidence are sufficient.
- Do not create related items automatically. Propose a split and explain the different cause, owner, test, or decision.

**Output:**

```yaml
output:
  state: "investigating"
  reason: ""
  nextAction:
    action: ""
    ownerRole: ""
    requiredCapability: "none"
  proposedConcernSplits: []
  humanDecisionRequired: null
```
