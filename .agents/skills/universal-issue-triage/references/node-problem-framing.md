## Node N1 — Problem framing and exact journey

**Purpose:** Reconstruct the problem without accepting the proposed solution.

**Input:** Work item, thread, attachments, capability declaration.

**Required work:**

1. Record the observed condition.
2. Identify the actor and situation.
3. State the Job-to-Be-Done.
4. Identify the interrupted step.
5. Record lost work context and recovery work.
6. Record the exact reported journey.
7. State the successful outcome.
8. Separate independent concerns.
9. List decisive unknowns.

**Output:**

```yaml
output:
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
  decisiveUnknowns: []
```

**Stop rule:** Return `needs-input` when the user job, pain, or exact journey is too unclear to guide investigation.
