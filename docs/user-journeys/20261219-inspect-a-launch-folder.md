# 20261219-inspect-a-launch-folder · Inspect a launch folder

| Scope | Description |
| --- | --- |
| Primary user | Developer new to a repository with read access to its checkout. |
| Trigger | A UI task raises a choice between launching Claude Code at the root and in `ui/`. |
| Job to be done | When a repository has several instruction files, I want to compare what each folder loads so I can choose where to launch. See [Predict startup context](../jtbd/20261219-predict-startup-context.md). |
| Starting conditions | The root `CLAUDE.md` imports a file. The checkout also contains a skill, nested UI instructions and a UI reviewer. |
| Success | The developer chooses a folder and explains the extra instructions and available reviewer, leaving the checkout and saved graph unchanged. |
| Map status | Current experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Find the checkout | Under **Bring a project**, enter the path and choose **Preview Claude Code import**. | Can I inspect this before importing? | Two checkouts may have similar names. | The preview identifies the intended root. |
| Read the root instructions | Follow the numbered list, open the imported file and choose **Back to sequence**. | Which file supplies this rule? | An import can obscure the origin of a rule. | The developer can place the imported text after its parent. |
| Compare folders | Set **Launch folder** to `ui/` and inspect **Discovered at startup**. | Does the reviewer run automatically? | Available agents and loaded instructions appear together in the preview. | The developer identifies `ui/CLAUDE.md` in the sequence and the reviewer under discovery. |
| Choose where to launch | Explain the choice for the UI task and close the preview. | Will this alter my project? | Import is also available here. | The folder choice and its justification are clear before any import. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Read the root instructions | A skill seems missing from the list. | Check **Discovered at startup** and read its invocation trigger. | Compare folders with the trigger in mind. |
| Compare folders | The nested instructions are absent. | Check the checkout path and selected folder against the local tree. | Return to Find the checkout or stop if the folder is unavailable. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One developer per checkout with both launch options. Start at the first root preview. Exclude practice attempts. Allow 30 minutes per starter.
- **Completion rate** — Share of distinct starters who justify a folder choice by distinguishing startup from delegation within 30 minutes. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first root preview to a justified folder choice that distinguishes startup from delegation. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Ask which text the parent reads immediately and check the checkout and saved graph for changes.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| After switching to `ui/`, the test checks the startup list for nested instructions and the discovery list for the reviewer. | [Startup browser test](../../tests/e2e/claude-startup.spec.ts) · Reviewed 2026-12-19 | Can a developer explain when the reviewer receives its instructions? | Unassigned · Include this distinction in the walkthrough. |
| Hypothesis — Developers may mistake discovery for execution. | Untested · 2026-12-19 | Would a trigger beside each reviewer clarify the difference? | Unassigned · Ask developers to predict the first loaded files before switching folders. Decision date open. |

## Product requirements

- [Claude Code startup preview](../prd/20261219-claude-code-startup-preview.md)

## Delivery stories

**Depends on** [Preview startup instructions](../user-stories/20261219-preview-startup-instructions.md).

**Related** [Startup guide](../user-guide.md#preview-claude-code-startup).
