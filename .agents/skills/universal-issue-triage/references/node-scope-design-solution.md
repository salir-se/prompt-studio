## Node family N8 — Scope, design, and solution analysis

These nodes can run in parallel after enough evidence exists.

| Node | Bounded job | Required output |
|---|---|---|
| `scope-impact` | Define affected actors, environments, frequency, interrupted work, recovery cost, and severity support | Confirmed scope and provisional or supported severity |
| `design-sufficiency` | Check whether accepted decisions define the required behavior | `sufficient`, `partial`, `missing`, or `conflicting` |
| `solution-fit` | Compare the proposed solution with the Job-to-Be-Done | Pain addressed, pain not addressed, assumptions, smaller and broader options |
| `workaround-quality` | Assess whether guidance reduces total effort or risk | One-time cost, recurring cost, sustainability, risk, and job restoration |
| `code-data-scope` | Identify likely components, data, owners, tests, rollout, and rollback boundaries | Planning scope with evidence limits |

### Workaround contract

```yaml
workaround:
  steps: []
  oneTimeCost: "unknown"
  recurringCost: "unknown"
  sustainable: "unknown"
  directlyRestoresJob: false
  risk: "unknown"
  remainingRecoveryWork: []
```

Do not call an action a useful workaround when it requires the user to complete the full blocked workload or repeat the same recovery work.

Do not assume that an empty queue is the correct steady state.
