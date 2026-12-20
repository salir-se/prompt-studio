## Node N11 — Language and claim verifier

**Purpose:** Check expression and claim strength. Do not add new facts.

Use fresh context when possible.

Check:

- unexplained domain terms;
- long or compound sentences;
- passive voice with a known actor;
- mixed terms for one concept;
- ambiguous pronouns;
- missing actor, action, or next step;
- claims stronger than their proof level;
- hypotheses without rejection steps;
- unsupported use of `because`, `confirmed`, or `root cause`.

**Output:**

```yaml
output:
  result: "pass"
  languageProblems: []
  claimProblems: []
  requiredRevisions: []
```
