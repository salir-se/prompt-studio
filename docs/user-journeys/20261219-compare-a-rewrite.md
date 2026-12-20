# 20261219-compare-a-rewrite · Compare a rewrite

| Scope | Description |
| --- | --- |
| Primary user | Prompt maintainer able to run evaluations and decide whether to adopt a revision. |
| Trigger | A shorter draft improves a routine answer but may weaken the response to a failed lookup. |
| Job to be done | When a rewrite looks better on one example, I want to compare the same cases across versions so I can decide whether to adopt it. See [Decide whether a change is better](../jtbd/20261219-compare-prompt-versions.md). |
| Starting conditions | The maintainer has a tagged baseline, current draft and suite covering normal and failed lookups. Both versions can use the same model, skills and tool responses. |
| Success | The maintainer records a reproducible decision to adopt, revise or keep the baseline and cites the cases that justify it. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Choose a reference | Open **Evaluations → Compare** and select the baseline tag and current draft. | Which version did we trust? | An older draft may resemble the tagged version. | Both selected revisions are identifiable. |
| Hold conditions steady | Use the same suite, model, skills and tool responses. Run the comparison and return when both finish. | Will both versions face the same failures? | A changed tool response can distort the comparison. | The maintainer can reproduce both sets of settings. |
| Inspect trade-offs | Read paired replies and checks for normal and failed lookups. | Did brevity cost us the required handoff? | An overall score may hide one important regression. | The maintainer lists improved, unchanged and regressed cases. |
| Decide what to keep | Record the decision, decisive examples and settings with the review. | Could a teammate explain this choice? | A preference alone gives little basis for adoption. | The decision is traceable to specific outcomes under matching conditions. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Hold conditions steady | One run uses a different tool response. | Align the settings and rerun both versions. | Resume with comparable results. |
| Inspect trade-offs | A judge prefers the shorter answer but the required handoff fails. | Inspect the actual reply and defer adoption until the rule is met or deliberately revised. | Record the decision to revise or keep the baseline. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One maintainer per baseline and draft pair with normal and failure cases. Start at the first selection of the comparison pair. Exclude practice attempts. Allow 2 days per starter.
- **Completion rate** — Share of distinct starters who justify a decision with comparable cases and reproducible settings within 2 days. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first selection of the comparison pair to a recorded decision supported by comparable cases and settings. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Ask a second reviewer to reproduce the decisive case and explain the weight given to the handoff requirement.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Maintainers may favor the highest score despite a failed required case. | Untested · 2026-12-19 | Would showing required failures first change adoption decisions? | Unassigned · Compare decisions made before and after reading the failing response. Decision date open. |

**Related** [Comparing prompt versions](../user-guide.md#run-and-compare-prompts).

## Product requirements

- [Suite execution](../prd/20261219-suite-execution.md)
- [Prompt version comparison](../prd/20261219-version-comparison.md)

## Delivery stories

- [Run a regression suite](../user-stories/20261219-run-a-regression-suite.md)
- [Compare a draft to a tagged version](../user-stories/20261219-compare-a-draft-to-a-tag.md)
- [Interpret a judge error](../user-stories/20261219-interpret-a-judge-error.md)
