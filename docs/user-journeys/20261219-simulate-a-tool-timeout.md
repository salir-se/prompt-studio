# 20261219-simulate-a-tool-timeout · Simulate a tool timeout

| Scope | Description |
| --- | --- |
| Primary user | Developer investigating a support incident with permission to run a controlled prompt. |
| Trigger | An order assistant reportedly invented a delivery estimate after a service timeout. |
| Job to be done | When a lookup fails in production, I want to reproduce its conditions safely so I can assess the response without contacting the live order service. See [Reproduce the target environment](../jtbd/20261219-reproduce-the-target-environment.md). |
| Starting conditions | The incident description, target model, skill, MCP tool definition and safe sample inputs are available. A mock can represent the timeout. |
| Success | The developer demonstrates a simulated timeout, ties the reply to its captured result and explains differences from the incident without a live lookup. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Reconstruct the request | Read the incident report, select the model and skill and supply safe representative values. | Which conditions mattered? | The report may omit some context. | The developer records known inputs and any substitutions. |
| Isolate the lookup | Inspect the MCP definition and choose a timeout mock under **Run → Tool responses**. | Which server owns this tool? | Different servers may expose similar names. | The intended lookup has a specific simulated result. |
| Verify the call | Check every binding before running. Inspect the captured mode, timeout result and reply. | Did the model receive the simulated failure? | A plausible reply alone cannot establish the call mode. | The captured lookup used the mock and returned the timeout. |
| Assess the reproduction | Compare the reply, tool behavior and available context with the report. | Did the invented estimate recur? | Matching a timeout does not guarantee identical wording. | The developer explains what recurred and which conditions differed. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Isolate the lookup | The intended mock is unavailable or points to a different server. | Stop before running and resolve the binding. | Recheck every binding or exit without a run. |
| Verify the call | The model skips the lookup. | Inspect the skill and inputs before attempting another controlled run. | Return to Reconstruct the request. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One developer per reported timeout with a controlled tool setup. Start at the first review of the incident inputs. Exclude practice attempts. Allow 1 day per starter.
- **Completion rate** — Share of distinct starters who capture a mock timeout and explain differences from the reported incident within 1 day. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first review of the incident inputs to a captured mock timeout and a qualified comparison with the incident. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Inspect the call record for any live lookup. Distinguish reproducing the conditions from reproducing the bad answer.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Developers may trust a timeout-like reply without checking which tool ran. | Untested · 2026-12-19 | Would showing call mode beside the reply help detect skipped lookups? | Unassigned · Ask developers to compare a mocked call and a reply with no call. Decision date open. |

**Related** [Run settings and tool bindings](../user-guide.md#run-and-compare-prompts).

## Product requirements

- [Project definitions](../prd/20261219-shared-definitions.md)
- [Model connection testing](../prd/20261219-provider-connection.md)
- [Tool execution bindings](../prd/20261219-tool-bindings.md)
- [Single prompt runs](../prd/20261219-single-runs.md)

## Delivery stories

- [Resolve definition conflicts](../user-stories/20261219-resolve-definition-conflicts.md)
- [Check a model connection](../user-stories/20261219-check-a-model-connection.md)
- [Choose a mock or live response](../user-stories/20261219-choose-a-tool-response.md)
- [Inspect the prompt behind a run](../user-stories/20261219-inspect-a-run.md)
