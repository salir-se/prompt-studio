# 20261219-question-a-tracking-rule · Question a tracking rule

| Scope | Description |
| --- | --- |
| Primary user | Prompt author who can comment on **Output** and consult a connected LLM. |
| Trigger | The author is unsure whether to omit `tracking` when the service has no number. |
| Job to be done | When a section leaves me unsure, I want to check an LLM’s recommendation against the contract so I can decide whether the wording needs a change. See [Resolve a prompt design question with an LLM](../jtbd/20261219-resolve-section-questions.md). |
| Starting conditions | The author can inspect the consumer contract and a sample response. The consumer can clarify gaps. |
| Success | The author can revisit the question, recommendation and evidence and decide whether to revise. Asking alone leaves the passage unchanged. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Ask about the passage | Select the rule, choose **Add comment** and ask “Should the field be omitted when the number is unknown? Explain using the contract. Leave the text unchanged for now.” Apply the comment. | Will asking change my draft? | A question could be read as an edit request. | The author can find the question on the unchanged passage. |
| Gather support | Ask the connected LLM to inspect the section, contract and sample. Return to the thread when it replies. | Which rule supports the answer? | A confident reply may lack a reference. | The author can compare the reply and cited requirement side by side. |
| Test the reasoning | Compare an omitted field with explicit `null` under a required nullable contract. | What would the consumer reject? | Required and nullable can seem contradictory. | The author can explain why omission fails while `null` passes. |
| Make a decision | Challenge assumptions or accept the explanation. If useful for future edits, save the agreed rationale before closing. | Should the wording change? | Closing early could lose an unresolved issue. | The author states a decision and can revisit its supporting evidence. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Gather support | The contract is silent. | Keep the thread open and ask the consumer what it expects. | Return to Test the reasoning after clarification or leave the decision open. |
| Test the reasoning | The recommendation conflicts with the sample. | Ask the integration developer to [verify the tracking contract](20261219-verify-a-tracking-contract.md). | Reassess the answer against the three examples. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One author per new tracking question submitted to a connected LLM. Start at the first applied question on the rule. Exclude practice attempts. Allow 3 days per starter.
- **Completion rate** — Share of distinct starters who justify a decision from the contract while preserving the original passage within 3 days. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first applied question on the rule to an evidence-backed decision with the original passage intact. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Ask the author to show the cited constraint and explain both alternatives. Count unsupported closures separately.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Authors may close a thread because the answer sounds certain. | Untested · 2026-12-19 | Would a contrasting invalid sample prompt a closer review? | Unassigned · Observe whether authors challenge an answer unsupported by the contract. Decision date open. |

**Related** [Agent review comments](../mcp.md#review-comments).

## Product requirements

- [Structured prompt contracts](../prd/20261219-structured-contracts.md)
- [Passage review comments](../prd/20261219-review-comments.md)
- [Reasoned answers to section questions](../prd/20261219-reasoned-section-answers.md) (proposed)
- [Private draft recovery](../prd/20261219-draft-recovery.md)

## Delivery stories

- [Validate an output example](../user-stories/20261219-validate-an-output-example.md)
- [Share an applied section question](../user-stories/20261219-share-an-applied-question.md)
- [Assess an LLM answer without an edit](../user-stories/20261219-assess-an-llm-answer.md) (proposed)
- [Recover an unfinished section comment](../user-stories/20261219-recover-a-section-comment.md)
