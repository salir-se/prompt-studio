# 20261219-draft-a-triage-prompt · Draft a triage prompt

| Scope | Description |
| --- | --- |
| Primary user | Prompt author with permission to create a support prompt. |
| Trigger | A support lead wants incoming messages sorted for a person who sets priorities. |
| Job to be done | When I receive a triage request, I want to describe the agent’s task and limits so I can give the support team a useful recommendation. See [Turn a task into a prompt](../jtbd/20261219-turn-a-task-into-a-prompt.md). |
| Starting conditions | The lead can explain who makes refund decisions. A safe refund example and a teammate for review are available. |
| Success | The author has a draft from which a teammate can explain the category, urgency and handoff without giving the agent refund authority. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Define the decision | Read the support brief, choose **New prompt** and name the task and its recipient. | Who acts on the result? | Sorting a request could imply deciding it. | The author identifies the human decision maker. |
| Set the limits | In **Write**, specify what to extract, when to escalate and who decides on a refund. | Where must the agent stop? | The brief may leave responsibility implicit. | The draft separates classification from authorization. |
| Try a refund request | Place the example beside the expected category, urgency and handoff. | Does the example respect the rule? | A helpful reply may promise a refund. | The example shows the information a person needs. |
| Get a second reading | Apply changes, share the draft with the designated teammate and return to their explanation. | Can someone use this without my briefing? | The teammate may rely on prior policy knowledge. | The teammate points to the wording that requires human review and explains the expected result. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Try a refund request | The example lets the agent issue a refund. | Revise both the boundary and example before saving. | Return to Set the limits. |
| Get a second reading | The teammate is unsure who decides. | Ask the lead to clarify authority and give the teammate the revised draft. | Repeat the reading after the clarification. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One author per new triage brief with a designated reader. Start at the first reading of the brief. Exclude practice attempts. Allow 3 days per starter.
- **Completion rate** — Share of distinct starters who obtain a teammate’s correct explanation of the output and handoff within 3 days. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first reading of the brief to an independent explanation of the expected output and human decision. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Ask the teammate to classify a different refund message using only the draft.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Examples may carry more weight than the written limit. | Untested · 2026-12-19 | Does a conflicting example change who readers think decides the refund? | Unassigned · Observe readers explaining two sample drafts and note which lines they cite. Decision date open. |

**Related** [Starting from an outcome](../guides/zero-to-hero.md#1-start-from-the-outcome).

## Product requirements

- [Standalone prompt creation](../prd/20261219-prompt-creation.md)

## Delivery stories

- [Create a standalone prompt](../user-stories/20261219-create-a-standalone-prompt.md)
