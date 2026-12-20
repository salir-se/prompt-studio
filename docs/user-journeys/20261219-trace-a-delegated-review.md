# 20261219-trace-a-delegated-review · Trace a delegated review

| Scope | Description |
| --- | --- |
| Primary user | Maintainer who can inspect the project’s loading sequence and review skill. |
| Trigger | A reviewer appears to follow instructions the parent agent has never seen in full. |
| Job to be done | When one agent delegates to another, I want to follow the information each receives so I can explain differences in their behavior. See [Trace what reaches each agent](../jtbd/20261219-trace-agent-context.md). |
| Starting conditions | The review sequence identifies a calling agent, a skill and a result field. Independent run evidence may be unavailable. |
| Success | The maintainer can trace the trigger, recipients and returned information and distinguish predicted effects from observed ones. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Find the caller | Open **Context graph** and focus on the sequence that starts the review. | Where does the review begin? | Several paths may invoke the same skill. | The maintainer identifies the parent and the review branch. |
| Trace the instructions | Follow discovery and invocation to the reviewer. | Who sees the full text? | A skill description may resemble its instructions. | The maintainer identifies the parent’s description and the reviewer’s full text. |
| Follow the result | Trace the returned field back to the caller and separate host configuration from agent input. | Does the caller inherit the whole review? | Host actions can resemble prompt content. | The maintainer names the field that crosses back. |
| Check the explanation | Compare the planned effects with independent run evidence where available. | What can I substantiate? | A diagram alone cannot confirm execution. | The maintainer labels the evidence or uncertainty for each transfer. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Trace the instructions | A source is declared but its contents are uncertain. | Check its path in the checkout and mark the effect unconfirmed. | Continue to Follow the result with a recorded gap. |
| Check the explanation | No independent run is available. | Present the trace as a prediction and list the missing evidence. | End with a qualified explanation. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One maintainer per project with a delegated review. Start at the first inspection of the review sequence. Exclude practice attempts. Allow 1 day per starter.
- **Completion rate** — Share of distinct starters who explain the round trip and identify which transfers remain predictions within 1 day. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first inspection of the review sequence to a qualified trace from discovery through the returned field. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Ask which instructions remain private to the reviewer and what evidence supports that answer.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Maintainers may interpret a planned transfer as a recorded run. | Untested · 2026-12-19 | Would labeling each predicted transfer help? | Unassigned · Compare explanations with and without evidence labels. Decision date open. |

**Related** [File effects](../user-guide.md#record-how-a-file-affects-context).

## Product requirements

- [Loading plans](../prd/20261219-loading-plans.md)
- [File effects in context](../prd/20261219-context-effects.md)

## Delivery stories

- [Focus on one sequence](../user-stories/20261219-focus-on-one-sequence.md)
- [Record a delegated file effect](../user-stories/20261219-record-a-delegated-effect.md)
