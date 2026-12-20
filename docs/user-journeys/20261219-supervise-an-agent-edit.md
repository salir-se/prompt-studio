# 20261219-supervise-an-agent-edit · Supervise an agent edit

| Scope | Description |
| --- | --- |
| Primary user | Prompt author overseeing a connected coding agent with two Studio projects open. |
| Trigger | The author needs an example added to one prompt while preserving its output contract. |
| Job to be done | When I delegate an edit, I want to follow the exact document being changed so I can intervene if the work exceeds my request. See [Supervise changes live](../jtbd/20261219-supervise-agent-edits.md). |
| Starting conditions | The connection is active. The author can distinguish the browser targets, inspect saved revisions and pause the agent. |
| Success | The author can attribute the requested example to the correct project and verify the contract and second project remained intact. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Confirm the destination | Compare the agent’s browser target, project and document with the open tab. Note the saved revision. | Which tab will receive the edit? | Two projects may contain similarly named prompts. | The author and agent identify one starting version. |
| Set the boundary | Ask the agent for one example with the existing output contract unchanged. | Is the scope clear? | An example may invite a contract rewrite. | The request names the document and protected rule. |
| Follow the change | Keep the intended document open while the agent works and check where the update appears. | Is the agent still in the right place? | A wait may mean the agent is editing elsewhere. | The author locates the revision associated with the request. |
| Decide whether to continue | Compare the new example, contract and other project with their starting state before allowing further work. | Did the change stay within scope? | A valid example can obscure unrelated edits. | The author verifies a single intended change against the request. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Follow the change | The agent targets the wrong tab. | Pause the agent, inspect any saved changes and correct the target before resuming. | Return to Confirm the destination. |
| Decide whether to continue | The output contract also changed. | Pause further work and correct the unwanted edit while preserving unrelated contributions. | Recheck the resulting revision. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One author per connected session with two open projects and one requested edit. Start at the first target check. Exclude practice attempts. Allow 1 hour per starter.
- **Completion rate** — Share of distinct starters who verify the requested example and confirm the contract and other project are intact within 1 hour. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first target check to a verified example in the target prompt with the contract and other project unchanged. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Compare the output contract and second project with their starting versions and record any wrong-target writes.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| Hypothesis — Identical prompt names may lead authors to trust the wrong tab. | Untested · 2026-12-19 | Which target details help distinguish the projects? | Unassigned · Observe authors checking two similar tabs before delegating. Decision date open. |

**Related** [Targeting the correct tab](../remote-control.md#target-identity).

## Product requirements

- [Document discovery](../prd/20261219-document-discovery.md)
- [Section editing](../prd/20261219-section-editing.md)
- [Live editor control](../prd/20261219-live-editor-control.md)

## Delivery stories

- [Follow project order](../user-stories/20261219-follow-project-order.md)
- [Read a section in isolation](../user-stories/20261219-read-a-section-in-isolation.md)
- [Delegate a section edit](../user-stories/20261219-delegate-a-section-edit.md)
- [Watch a connected agent edit](../user-stories/20261219-watch-an-agent-edit.md)
