# Prompt Studio (PS)

Match the task to the keywords below. Before acting, read only the matching guides or sections.

## Agent Responsibilities

- Protect user drafts and unrelated work, use least privilege, and confirm destructive actions before proceeding.
- Update project code and the affected docs, examples, and index entries in the same change.
- Keep changes small, isolated, and reversible, with one responsibility per component (SRP).
- Record every out-of-scope finding in a new or existing GitHub issue with evidence and impact. Prioritize the fix separately in the backlog.
- Define expected behavior with Given/When/Then examples (BDD).
- Write a failing test, make it pass with the smallest change, then refactor (TDD).
- Choose the simplest solution (KISS), keep shared rules in one place (DRY), and build only what the task needs (YAGNI).
- Test normal, edge, and failure cases through affected entry points and report any failures or gaps in verification.
- [Clean up workspaces and artifacts](docs/development.md#workspace-housekeeping) after checks and merges. Preserve drafts and report anything left behind.

## Developing Prompt Studio

- [Setup, Bun, install, Vite, starter catalog](docs/development.md#requirements)
- [Start the full app, standalone, local server](docs/development.md#run-the-standalone-app)
- [Find code, packages, repository layout](docs/development.md#repository-layout)
- [UI, navigation, panels, draft preservation](docs/navigation-map.md#cross-screen-rules-to-preserve)
- [Storage, migration, .design.json](docs/adr/20261201-clean-prompt-markdown.md)
- [JTBD, user journeys, user stories, PRDs, ADRs](docs/README.md)
- [Triage a GitHub issue or reproduce a bug](.agents/skills/universal-issue-triage/SKILL.md)
- [Bug, issue triage, PR, pull request](docs/development.md#issues-and-pull-requests)
- [Split a branch into a PR train, stacked pull requests](.claude/skills/slice-pr-train/SKILL.md)
- [Lint, tests, CI, Playwright](docs/development.md#checks)
- [Release, package preview, publish](docs/publishing.md)
- [Demo, tutorial, screenshots](docs/development.md#recording-tutorials)
- [PS vocabulary, feature names](docs/ps-vocabulary.md)

## PS Remote Control

- [WebSocket, target tab, browserId, remote edits](docs/remote-control.md#target-identity)
- [CLI, ps commands, flags](docs/cli.md)
- [MCP server, MCP tools, agent integration](docs/mcp.md)

## Developing Prompts with Prompt Studio

- [Prompt design principles, requirements, contracts, workflows](docs/prompt-design-principles.md#design-principles)
- [Sentence rationale, reasoning annotations](docs/prompt-design-principles.md#reasoning-annotations)

### Interactive Development

- [User guide, open a project, edit prompts](docs/user-guide.md#project-workflow)
- [Claude Code startup, launch folder, import](docs/user-guide.md#preview-claude-code-startup)
- [Context graph, loading order, branches](docs/user-guide.md#trace-how-a-project-loads-documents)
- [Refresh from Git and disk, conflicts](docs/user-guide.md#review-external-prompt-changes)
- [Missing files, references, recovery](docs/user-guide.md#files-and-recovery)
- [Verify, prompt checks, paragraph coverage](docs/user-guide.md#add-a-verification-harness)
- [Run, evaluations, mock tools, test suites, compare versions](docs/user-guide.md#run-and-compare-prompts)
