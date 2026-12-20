# 20261219-save-a-timeout-regression · Save a timeout regression

| Scope | Description |
| --- | --- |
| Primary user | Tester who can save evaluation cases and run two prompt revisions. |
| Trigger | A failed lookup produced an invented delivery date, and a fix needs a repeatable check. |
| Job to be done | When a prompt invents a delivery estimate, I want to preserve the failing conditions so I can catch the same mistake after later edits. See [Prevent repeat failures](../jtbd/20261219-prevent-repeat-failures.md). |
| Starting conditions | The tester has the failing version, a corrected revision, a safe order request, a controlled timeout and the intended fallback. |
| Success | A reopened case rejects the known bad answer and accepts the intended fallback under the same conditions. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Capture the failure | In **Evaluations → Test suites**, create a case with the safe request and controlled timeout. | Which inputs made the error visible? | A live service might return a different result. | The saved setup identifies the request and timeout. |
| Define a useful check | State the fallback and add a check that rejects the known invented delivery date. Save the case. | What makes an answer unsafe here? | Checking only for an apology can miss a false promise. | The expected action and prohibited claim are explicit. |
| Prove the difference | Run the case against the failing version and then the correction. Inspect both replies and results. | Did the check catch the original mistake? | A pass may reflect a skipped tool call. | The known failure is flagged and the corrected response passes with the same timeout. |
| Prepare for the next edit | Reopen the suite and confirm its inputs and expectations. Repeat the case. | Can I reproduce these conditions later? | A temporary tool setting may be lost. | The tester can repeat the comparison from the saved case. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Prove the difference | Both versions pass. | Inspect captured tool modes and actual replies. Strengthen the check against the observed failure. | Repeat both runs after revising the check. |
| Capture the failure | The original conditions are uncertain. | Ask the developer to [simulate the timeout](20261219-simulate-a-tool-timeout.md) and identify any differences. | Resume when the failure conditions are clear. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One tester per known timeout failure with both prompt revisions. Start at creation of the first timeout case. Exclude practice attempts. Allow 2 days per starter.
- **Completion rate** — Share of distinct starters who replay the saved case and distinguish the failing and corrected replies within 2 days. Count only starters whose full observation window has elapsed.
- **Time to value** — From creation of the first timeout case to a reopened case that distinguishes the failing and corrected replies. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Try a different invented date to expose checks that reject only a single literal answer.
- **Repeat use** — Rerun the saved case after each change to the fallback rule.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — A check tied to one date may miss another invented promise. | Untested · 2026-12-19 | Would varying the date reveal a weak expectation? | Unassigned · Compare results for two false estimates and a valid fallback. Decision date open. |

**Related** [Saving reusable cases](../remote-control.md#save-a-suite).

## Product requirements

- [Regression suite authoring](../prd/20261219-regression-suites.md)
- [Suite execution](../prd/20261219-suite-execution.md)

## Delivery stories

- [Save a regression case](../user-stories/20261219-save-a-regression-case.md)
- [Run a regression suite](../user-stories/20261219-run-a-regression-suite.md)
