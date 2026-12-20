# 20261219-revise-one-section · Revise one section

| Scope | Description |
| --- | --- |
| Primary user | Editor responsible for a long prompt with permission to change its summary section. |
| Trigger | A shorter format reduces the summary limit from 150 to 100 words while the sourcing rules still apply. |
| Job to be done | When one limit changes in a long prompt, I want to find the affected examples so I can revise them while preserving unrelated instructions. See [Work on one part of a long prompt](../jtbd/20261219-focus-on-one-section.md). |
| Starting conditions | The editor has the prior prompt, an example summary and the existing sourcing requirements. |
| Success | The editor can show the 100-word limit and a compliant example and verify that the sourcing rules are intact. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Locate the rule | Find the summary in **Explorer**, open it in **Graph** and read its notes and output requirements. | Why was the old limit chosen? | The number may also appear in unrelated sections. | The editor identifies the governing rule and its example. |
| Update the section | Choose **Edit section**, replace the limit and apply the section edit. | What else changed? | A nearby sourcing rule could be altered accidentally. | The section now says 100 words. |
| Check the example | Count the example’s words and shorten it if necessary, preserving its citations. | Can I meet the limit without losing sources? | Removing citations is an easy shortcut. | The example fits the limit and still cites its sources. |
| Verify the scope | Compare affected passages with the prior version and look for the old limit. | Is there a second instruction? | A conflicting rule may be far from the example. | The editor can justify every changed passage and confirm the sourcing text is intact. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Verify the scope | Another section still allows 150 words. | Check the rationale for both limits and resolve any conflict before approval. | Return to Update the section if both govern this summary. |
| Check the example | The shorter version drops citations. | Condense the prose and restore the references. | Recount the revised example. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One editor per prompt with the 150-word rule and a cited example. Start at the first lookup of the summary rule. Exclude practice attempts. Allow 1 day per starter.
- **Completion rate** — Share of distinct starters who verify the limit and example while preserving sourcing rules within 1 day. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first lookup of the summary rule to a verified 100-word rule with a compliant example and intact sourcing. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Independently count words, compare sourcing clauses and check for conflicting limits.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Editors may overlook a second limit when focused on one section. | Untested · 2026-12-19 | Would showing related examples reveal the conflict? | Unassigned · Ask editors to find a conflicting limit elsewhere in a sample prompt. Decision date open. |

**Related** [Section identities](../prompt-design-principles.md#section-identities).

## Product requirements

- [Section editing](../prd/20261219-section-editing.md)
- [Section feedback previews](../prd/20261219-section-feedback.md)
- [Editor navigation and deep links](../prd/20261219-editor-navigation.md)

## Delivery stories

- [Edit a parent section](../user-stories/20261219-edit-a-parent-section.md)
- [Read a section in isolation](../user-stories/20261219-read-a-section-in-isolation.md)
- [Delegate a section edit](../user-stories/20261219-delegate-a-section-edit.md)
- [Inspect section feedback](../user-stories/20261219-inspect-section-feedback.md)
- [Return to the loading plan](../user-stories/20261219-return-to-the-loading-plan.md)
