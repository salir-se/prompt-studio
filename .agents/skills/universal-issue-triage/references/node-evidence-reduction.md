## Node N3 — Evidence reduction

**Preferred implementation:** Deterministic code.

**Purpose:** Convert independent node outputs into one compact evidence ledger.

**Required work:**

- validate schemas;
- count expected and received nodes;
- deduplicate claims;
- preserve references and proof levels;
- expose contradictions;
- record unavailable and failed evidence sources;
- limit context size.

**Output:**

```yaml
output:
  sourceCoverage:
    expected: []
    completed: []
    unavailable: []
    blocked: []
    failed: []
  facts: []
  inferences: []
  contradictions: []
  unknowns: []
  retractions: []
  evidenceForNextNodes: []
  completeEnoughForHypotheses: false
```

**Failure rule:** Do not mark the evidence set complete when a required node is missing.
