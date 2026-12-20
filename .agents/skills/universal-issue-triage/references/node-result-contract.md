# 4. Universal node result contract

Every LLM node must return this envelope.

```yaml
nodeResult:
  nodeId: "problem-framing"
  nodeVersion: "4.0"
  inputFingerprint: "sha256-or-runtime-id"
  status: "complete"

  facts: []
  inferences: []
  contradictions: []
  unknowns: []
  retractions: []

  output: {}

  limitations: []
  requiredFollowUp: []

  nextAction:
    action: "Run independent evidence nodes."
    ownerRole: "orchestrator"
    requiredCapability: "none"
```

Each evidence or claim item should use this shape:

```yaml
claim:
  id: "C-001"
  type: "fact"
  statement: "The user reports that both cards expand after returning to Conversations."
  questionAnswered: "What happens in the reported journey?"
  proofLevel: "reported-observation"
  sourceReferences: ["comment-17"]
  scope:
    actor: "sales operator"
    environment: "reported workspace"
    journey: "change Outreach tab, then return"
    revision: "unknown"
  limitations: ["The technical cause is not known."]
```

Do not duplicate the same prose across several fields. Use claim identifiers to link evidence, hypotheses, and conclusions.

---
