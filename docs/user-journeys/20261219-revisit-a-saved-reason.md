# 20261219-revisit-a-saved-reason · Revisit a saved reason

| Scope | Description |
| --- | --- |
| Primary user | Prompt author with permission to edit and reopen a saved project. |
| Trigger | A restriction to supplied evidence may look unnecessary when the author returns to revise the prompt. |
| Job to be done | When I revisit a passage, I want to recover its purpose so I can judge whether an edit would weaken a requirement. See [Preserve instruction intent](../jtbd/20261219-preserve-instruction-intent.md). |
| Starting conditions | The saved plain prompt includes “only the supplied evidence” and has no substitutions. The author can compare the original text. |
| Success | After reopening, the author can explain the restriction at the right passage and verify the model input still matches the original. |
| Map status | Current experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Mark the restriction | In **Write → Markdown**, select “only the supplied evidence” and choose **Annotate**. | How much text does the reason cover? | The surrounding paragraph contains other rules. | The selection isolates the restriction. |
| Record the intent | Enter “Keep claims grounded in documents the reader can check.” Choose **Add note**, then **Apply changes**. | Will I remember why I wrote this? | An explanation in the prompt itself would change the request. | A saved note accompanies the passage. |
| Return to the passage | Reopen the project and prompt, open **Notes** and follow the explanation to its highlight. | Which claim did this protect? | Similar phrases may appear elsewhere. | The author finds and explains the original restriction. |
| Check the model input | Compare the raw **Final prompt** with the original text. | Will the model see my explanation? | The note is visible alongside the editor. | The text matches exactly and the reason stays in the note. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Return to the passage | A later edit detached the note. | Confirm the reason still applies, select the replacement passage and choose **Attach to selection** in **Notes**. | Reopen the note and verify the new target against the revised prompt. |
| Return to the passage | The restriction no longer applies. | Leave the note detached while checking the requirement with its author. | End without attaching a misleading explanation. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One author per plain prompt receiving its first reasoning note. Start at the first selection for annotation. Exclude practice attempts. Allow 7 days per starter.
- **Completion rate** — Share of distinct starters who find the saved reason after reopening and confirm unchanged model input within 7 days. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first selection for annotation to a correctly located explanation after reopening with unchanged model input. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Ask the author to describe the risk of removing the rule. Compare raw text before and after adding only the note.
- **Repeat use** — At the next revision, check whether the author consults the reason before changing the restriction.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| The note test checks the highlight and saved explanation after reload and compares the raw final text with the original. | [Reasoning note browser test](../../tests/e2e/reasoning.spec.ts) · Reviewed 2026-12-19 | Can an author find the reason unaided on return? | Unassigned · Observe the first action after reopening. |
| Hypothesis — Similar passages may lead authors to apply a reason to the wrong rule. | Untested · 2026-12-19 | Does the highlight resolve the ambiguity? | Unassigned · Ask authors to locate the rule among two similar passages. Decision date open. |

**Depends on** [Save a reasoning note](../user-stories/20261219-save-a-reasoning-note.md).

**Related** [Annotation guide](../user-guide.md#explain-a-passage-with-a-reasoning-note).

## Product requirements

- [Reasoning notes](../prd/20261219-reasoning-notes.md)
- [Section feedback previews](../prd/20261219-section-feedback.md)

## Delivery stories

- [Inspect section feedback](../user-stories/20261219-inspect-section-feedback.md)
