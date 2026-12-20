# 6. Canonical graph record

Keep one record across nodes and runs.

```yaml
triageGraph:
  schemaVersion: "4.0"
  runId: ""
  itemReference: ""
  platform: ""
  itemFingerprint: ""
  analyzedRevision: "unknown"
  executionMode: "single-call"

  capabilitiesReference: ""

  graph:
    expectedNodes: []
    completedNodes: []
    unavailableNodes: []
    blockedNodes: []
    failedNodes: []
    staleNodes: []
    edges: []
    exclusiveResources: []

  problem:
    observation: ""
    actor: "unknown"
    situation: "unknown"
    desiredProgress: "unknown"
    interruptedStep: "unknown"
    lostWorkContext: []
    recoveryWork: []
    exactJourney: []
    successOutcome: "unknown"
    proposedSolution: null
    independentConcerns: []

  evidence:
    claims: []
    contradictions: []
    retractions: []
    unknowns: []
    sourceCoverage: {}

  clarification:
    questions: []
    answers: []

  diagnostics:
    requested: []
    completed: []

  causality:
    targets: []
    hypotheses: []
    verifierResults: []
    status: "cause-unknown"
    confirmedCauses: []

  scope:
    affectedActors: []
    affectedEnvironments: []
    affectedComponents: []
    frequency: "unknown"
    severity: "unknown"
    severitySupport: "unknown"
    priorityRecommendation: "unknown"

  design:
    status: "unknown"
    decisionRequired: null

  solution:
    proposedSolutionFit: "unknown"
    alternatives: []
    workaround: null
    completionCriteria: []

  readiness:
    state: "investigating"
    reason: ""

  nextAction:
    action: ""
    ownerRole: "unknown"
    requiredCapability: "none"

  publication:
    mode: "output-only"
    canonicalRecordReference: null
    published: false
```

The canonical record is the source for publication. Do not maintain a separate, contradictory prose analysis.

---
