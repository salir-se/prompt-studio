# 20261219-walk-an-order-lookup · Walk an order lookup

| Scope | Description |
| --- | --- |
| Primary user | Prompt designer reviewing the order assistant before connecting a service. |
| Trigger | An order workflow is ready for its first review, including failed lookups. |
| Job to be done | When a prompt branches on order data, I want to walk each path so I can catch decisions the agent would have to invent. See [Check the decision logic](../jtbd/20261219-check-decision-logic.md). |
| Starting conditions | The designer can inspect the instructions and workflow and has examples for a valid order, missing identifier, unknown order and timeout. |
| Success | The designer can explain the response, exit and handoff responsibility for each case without contacting the live service. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Trace a valid order | In **Design**, follow the identifier through the lookup to the normal response. | What justifies returning the details? | The workflow may skip a prerequisite. | The designer identifies the required input and lookup result. |
| Separate missing inputs from missing orders | Walk a request without an identifier and a lookup with an unknown order. | When should I ask for more information? | Both cases can sound like “order missing.” | Each case has a distinct decision point and a permitted response. |
| Follow a timeout | Walk a service timeout and locate the fallback and its recipient. | Who takes over if the service fails? | A retry may lead back to the same decision. | A stopping condition and responsible person are clear. |
| Check the exits | Compare each path with its governing instruction, allowed output and exit. | Could an agent still guess the next step? | A plausible diagram can conflict with the prompt. | The designer accounts for all four outcomes without a live call. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Follow a timeout | The path has no exit. | Add an explicit fallback to both the workflow and instructions. | Walk the timeout again. |
| Check the exits | The escalation rule is ambiguous. | Record the missing evidence and [audit the escalation rule](20261219-audit-an-escalation-rule.md). | Resume when the handoff is clear. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One designer per order workflow with all four examples. Start at the first walkthrough of a valid order. Exclude practice attempts. Allow 1 day per starter.
- **Completion rate** — Share of distinct starters who explain all four exits and identify who handles each handoff within 1 day. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first walkthrough of a valid order to four explained exits with named handoff responsibilities. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Ask the designer to identify the first different decision for two failure cases. Check that no live tool ran.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Designers may merge an unknown order and a missing identifier into one failure. | Untested · 2026-12-19 | Would a pair of contrasting requests expose the distinction? | Unassigned · Observe which path designers take before and after the lookup. Decision date open. |

**Related** [Workflow design](../guides/zero-to-hero.md#3-choose-an-architecture).

## Product requirements

- [Workflow design](../prd/20261219-workflow-design.md)

## Delivery stories

- [Apply a workflow pattern](../user-stories/20261219-apply-a-workflow-pattern.md)
