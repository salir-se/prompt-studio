# UJ · Compare a rewrite

**Status** Proposed

A maintainer has a tagged baseline, a shorter draft and a suite with normal and failed lookups.

## Steps

1. Open **Evaluations → Compare** and select the baseline tag and current draft.
2. Choose the same suite, model, skills and tool responses for both versions. Run the comparison.
3. Inspect the outputs and checks case by case. Record which cases improved or regressed and whether to
   adopt the draft.

## Recovery

If a judge favors the shorter answer but a required handoff fails, inspect the failing response and
defer adoption until the requirement is met or deliberately revised.

## Outcome

The maintainer can justify the decision with specific cases and reproduce the comparison settings.

**Job** [Decide whether a change is better](../jtbd/20261219-compare-prompt-versions.md).

**Related** [Comparing prompt versions](../user-guide.md#run-and-compare-prompts).
