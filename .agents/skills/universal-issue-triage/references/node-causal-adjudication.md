## Node N7 — Causal adjudication

**Purpose:** Combine verifier results without overstating certainty.

Use one result:

```text
confirmed
supported
untested
rejected
multiple-causes
cause-unknown
```

`confirmed` requires the complete root-cause conditions from the Runtime Core.

**Output:**

```yaml
output:
  causalTarget: ""
  status: "cause-unknown"
  confirmedCause: null
  supportedHypotheses: []
  rejectedHypotheses: []
  decisiveUnknowns: []
  recurrenceExplanation: "unknown"
  nextEvidenceAction: ""
```

When several independent causes exist, preserve them. Do not force one cause for simplicity.
