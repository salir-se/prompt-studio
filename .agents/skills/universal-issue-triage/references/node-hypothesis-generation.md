## Node N5 — Hypothesis generation

**Purpose:** Create a small set of testable explanations from the reduced evidence.

Name one causal target for each hypothesis.

Publish no more than three active hypotheses.

```yaml
hypothesis:
  id: "H-001"
  causalTarget: "Why is card state not restored after this tab-switch journey?"
  statement: "A possible cause is that the card identifier changes after route navigation."
  status: "untested"
  observationsExplained: []
  observationsNotExplained: []
  evidenceFor: []
  evidenceAgainst: []
  assumptions: []
  verificationSteps:
    - actorRole: "developer"
      action: "Record the identifier before and after the route change."
      expectedIfTrue: "The identifier changes and another persistence record is read."
      expectedIfFalse: "The identifier remains stable. Inspect initialization or a later reset."
      requiredCapability: "runExactJourney"
      safetyLimits: ["Use staging or a local fixture."]
```

**Rules:**

- Prefer hypotheses that explain all decisive observations.
- State unexplained observations.
- Include evidence against each hypothesis.
- Do not use `root cause` in this node.
