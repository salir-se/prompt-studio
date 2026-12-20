# Universal Issue Triage Skill 4.0.0

A portable Agent Skill for evidence-led triage of software issues, incidents, support reports, feature requests, and other work items.

The skill is platform-neutral. It includes adapters for GitHub, GitHub Enterprise, GitLab, and Azure DevOps. It can run as a simple single-agent sequence or as a bounded dependency graph.

## Key properties

- Clear Technical English is mandatory.
- Job-to-Be-Done framing happens before solution assessment.
- Exact user journeys take priority over proxy tests.
- Facts, inferences, hypotheses, proposals, unknowns, and retractions stay separate.
- Clarification questions and scoped administrator diagnostics are first-class work.
- Every hypothesis includes confirmation and rejection steps.
- Root-cause language requires a causal test.
- Publication adapts to tools that can edit, append, or only return output.
- Human approval remains required for risky decisions and state changes.

## Install

Keep the directory name `universal-issue-triage`; it must match the `name` in `SKILL.md`.

### Codex

Personal installation:

```bash
mkdir -p "$HOME/.agents/skills"
cp -R universal-issue-triage "$HOME/.agents/skills/"
```

Repository installation:

```bash
mkdir -p .agents/skills
cp -R universal-issue-triage .agents/skills/
```

Invoke explicitly with `$universal-issue-triage`, or let Codex select it from the description.

### Claude Code

Personal installation:

```bash
mkdir -p "$HOME/.claude/skills"
cp -R universal-issue-triage "$HOME/.claude/skills/"
```

Repository installation:

```bash
mkdir -p .claude/skills
cp -R universal-issue-triage .claude/skills/
```

Invoke explicitly with `/universal-issue-triage`, or let Claude select it from the description.

### Other Agent Skills clients

Point the client at the `universal-issue-triage` directory. The minimum required file is `SKILL.md`. Supporting files use the standard `references/`, `scripts/`, and `assets/` layout.

## Recommended invocation

```text
Triage work item <reference>. Use available issue, repository, build,
and diagnostic tools. Do not implement a fix. Publish only actions
supported by the declared capabilities.
```

For a restricted tool environment, provide an explicit capability declaration from `assets/capability-declaration.yaml`.

## Graph orchestration

A graph-capable runtime should load only:

```text
SKILL.md core direction
+ references/runtime-core.md
+ one active node reference
+ one platform adapter
+ capability declaration
+ evidence needed by that node
```

Use `scripts/build_prompt.py` to assemble a bounded node prompt.

Example:

```bash
python scripts/build_prompt.py   --node problem-framing   --adapter github   --capabilities assets/capability-declaration.yaml   --record /path/to/current-record.yaml   --output /tmp/problem-framing-prompt.md
```

List supported nodes:

```bash
python scripts/build_prompt.py --list-nodes
```

## Validate the package

```bash
python scripts/validate_skill.py
```

Validate a JSON or YAML record:

```bash
python scripts/validate_record.py record.yaml --schema schemas/triage-record.schema.json
```

Run the language heuristic:

```bash
python scripts/check_clear_technical_english.py triage-update.md
```

The language script is a warning tool. It does not prove formal ASD-STE100 compliance.

## File guide

- `SKILL.md` — concise runtime instruction and progressive-disclosure map.
- `references/runtime-core.md` — mandatory rules for every graph node.
- `references/orchestrator-contract.md` — graph selection, edges, reducers, budgets, failures, and human checkpoints.
- `references/node-*.md` — bounded node contracts.
- `references/platform-*.md` — platform mappings and capability cautions.
- `references/full-spec-v4.md` — complete version 4 design reference.
- `references/legacy-v3.md` — retained phase-based version 3 instruction.
- `assets/` — editable templates.
- `schemas/` — JSON Schema contracts.
- `scripts/` — dependency-light prompt assembly and validation tools.
- `evals/` — conformance cases based on observed triage failure modes.

## Distribution note

This copy is distributed under [Apache-2.0](LICENSE-NOTICE.md).
