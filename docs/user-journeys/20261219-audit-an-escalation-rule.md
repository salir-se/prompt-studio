# 20261219-audit-an-escalation-rule · Audit an escalation rule

| Scope | Description |
| --- | --- |
| Primary user | Reviewer with access to the prompt, its rationale, verification criteria and available cases. |
| Trigger | A release review calls for evidence that missing orders reach a human. |
| Job to be done | When a required handoff is up for review, I want to distinguish wording checks from behavioral evidence so I can identify what still needs testing. See [Find unverified requirements](../jtbd/20261219-find-unverified-requirements.md). |
| Starting conditions | The prompt requires escalation when an order cannot be found. The reviewer can inspect existing checks and their scope. |
| Success | The reviewer explains what the checks establish and names any missing or stale evidence for the actual handoff. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Locate the promise | Find the escalation passage and open **Coverage & requirements → Paragraph coverage**. | Which instruction requires the handoff? | Several passages mention missing orders. | The reviewer identifies the governing passage. |
| Read the intent | Read the linked reason and criterion against the current wording. | What should happen to the customer? | A rewrite may have detached the explanation. | The reviewer can name the trigger and expected recipient. |
| Inspect the check | Look for a literal “escalate” check and compare it with the required action. | Could a reply contain that word and still fail? | A text match can look sufficient. | The reviewer describes the limit of each check. |
| Judge the evidence | Look for a missing-order case, inspect its result and record gaps or stale results. | Did a human actually receive the handoff? | An older run may cover a different rule. | The reviewer distinguishes supported behavior from any remaining test needed. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Read the intent | The reason is detached. | Confirm it still applies before attaching it to the replacement passage. | Recheck the criterion and any literal check. |
| Judge the evidence | No case exercises the missing-order branch. | Record the missing trigger, expected handoff and evidence needed from a tester. | End with an explicit verification gap. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One reviewer per escalation rule under review. Start at the first inspection of the escalation passage. Exclude practice attempts. Allow 1 day per starter.
- **Completion rate** — Share of distinct starters who document what the checks establish and what evidence is missing within 1 day. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first inspection of the escalation passage to a documented assessment of the handoff evidence and any gaps. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Offer a reply containing “escalate” with no handoff and ask whether the existing checks would catch it.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — A positive text check may lead reviewers to infer that a handoff occurred. | Untested · 2026-12-19 | Would separating literal checks from case results change that judgment? | Unassigned · Observe reviewers assessing a keyword match with no handoff evidence. Decision date open. |

**Related** [Paragraph coverage](../user-guide.md#check-individual-paragraphs).

## Product requirements

- [Review of proposed checks](../prd/20261219-verification-proposals.md)
- [Paragraph coverage](../prd/20261219-paragraph-coverage.md)
- [AI review of a saved prompt](../prd/20261219-saved-profile-review.md)

## Delivery stories

- [Decide on an agent’s proposed check](../user-stories/20261219-decide-on-a-check.md)
- [Audit paragraph evidence](../user-stories/20261219-audit-paragraph-links.md)
- [Recognize stale review evidence](../user-stories/20261219-reject-stale-review-evidence.md)
