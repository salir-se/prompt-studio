## Node N10 — Publication draft

**Purpose:** Explain the current result to a human. Do not perform new investigation.

Use the publication mode supplied by the platform adapter:

```text
edit-existing
append-update
external-record
output-only
```

When editing is unavailable, publish a short update. State which earlier claim it supersedes. Do not repeat the complete history.

Target 500 words or fewer in the main update.

```markdown
## Triage status

**Current state:** <state>

### What the person is trying to do

<job and successful outcome>

### What interrupts the work

<exact observation and recovery work>

### What the evidence shows

- **Fact:** ...
- **Inference:** ...
- **Unknown:** ...
- **Correction:** ...

### Current cause status

<confirmed cause, supported hypothesis, or cause unknown>

### How to verify the hypothesis

1. <step>
2. <step>

**If correct:** <expected result>

**If rejected:** <expected result>

### Need from a person or administrator

<question, authorization, decision, or `None`>

### Next action

<one exact action and responsible role>

<details>
<summary>Technical evidence</summary>

<references, paths, logs, tests, revisions, and limitations>

</details>
```

Do not say that publication occurred unless a tool result confirms it.
