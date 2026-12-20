# 20261219-preview-a-customer-message · Preview a customer message

| Scope | Description |
| --- | --- |
| Primary user | Prompt author preparing a support request with access to sample variables. |
| Trigger | The author wants to check the assembled message before spending money on a run. |
| Job to be done | When a template combines customer data with instructions, I want to trace a sample through the assembled request so I can catch mistakes before a model call. See [Inspect the final model input](../jtbd/20261219-inspect-final-model-input.md). |
| Starting conditions | A saved template has a customer-message placeholder and a private reasoning note. The author has a distinctive, non-sensitive sample. |
| Success | The author identifies the sample and its boundaries in the assembled text and verifies that the source retains its placeholder, the note stays private and no model call occurred. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Choose a recognizable message | Enter a safe sample value in **Variables**. | Will I recognize it in the request? | A generic message could match an existing example. | The author can name a distinctive phrase to find. |
| Locate the insertion | Open **Final prompt**, inspect the sample preview and find the phrase. | Which instructions surround it? | Long instructions can hide the boundary. | The author identifies where customer text begins and ends. |
| Compare with the source | Check the original placeholder against the preview and search for the private note. | Did previewing change my template? | Rendered text can resemble an edit to the source. | The source retains the placeholder and the preview excludes the note. |
| Decide whether to run | Review the assembled request and stop before sending it. | Is the sample in the intended place? | A convincing preview may still contain another unresolved variable. | The author can explain the substitution and identify remaining problems without a call. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Locate the insertion | The placeholder survives in the preview. | Compare spelling with the declared variable and check its sample value. | Preview again after correcting the mismatch. |
| Compare with the source | Private text appears in the preview. | Stop before sending and inspect the template for copied notes. | Return to Compare with the source after removing any unintended text. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One author per support template with a message variable and a private note. Start at the first sample entry. Exclude practice attempts. Allow 30 minutes per starter.
- **Completion rate** — Share of distinct starters who trace the sample and confirm the original placeholder remains intact without making a model call within 30 minutes. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first sample entry to a verified substitution with the original placeholder intact and no call. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Check the preview for private note text and confirm the walkthrough made no model request.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Authors may mistake the assembled preview for editable source. | Untested · 2026-12-19 | Would showing both texts help authors spot an unresolved variable? | Unassigned · Ask authors to locate the placeholder and its replacement in the two views. Decision date open. |

**Related** [Sample previews](../user-guide.md#project-workflow).

## Product requirements

- [Project definitions](../prd/20261219-shared-definitions.md)
- [Final prompt preview](../prd/20261219-final-prompt-preview.md)
- [Single prompt runs](../prd/20261219-single-runs.md)

## Delivery stories

- [Resolve definition conflicts](../user-stories/20261219-resolve-definition-conflicts.md)
- [Inspect sample substitution](../user-stories/20261219-inspect-sample-substitution.md)
- [Inspect the prompt behind a run](../user-stories/20261219-inspect-a-run.md)
