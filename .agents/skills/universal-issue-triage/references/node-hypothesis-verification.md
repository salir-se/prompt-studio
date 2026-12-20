## Node N6 — Independent hypothesis verifier

**Purpose:** Try to reject one hypothesis.

**Context:** Fresh. Do not include the hypothesis author's conversation.

**Input:** One hypothesis, relevant evidence references, one verification question, available tools.

**Output:**

```yaml
output:
  hypothesisId: "H-001"
  verdict: "insufficient-evidence"
  verifiedObservations: []
  contradictionsFound: []
  missingEvidence: []
  counterTest: ""
  scopeConfirmed: []
  scopeNotConfirmed: []
  reason: ""
```

Use one verdict:

```text
supported
rejected
insufficient-evidence
blocked
```

A verifier must check an anchor. It must not accept `the worker said it passed` as evidence.
