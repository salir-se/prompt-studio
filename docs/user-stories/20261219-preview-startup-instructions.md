# US · Preview startup instructions

**Status** Implemented

As a developer, I want to preview instructions for a launch folder so I can tell which guidance
will apply before starting a session.

## Acceptance examples

- **Given** a checkout without a `prompts/` directory, **when** I preview its root,
  **then** the startup list includes the root `CLAUDE.md` followed by its imported document.
  A skill available on invocation appears separately.
- **Given** nested instructions in `ui/CLAUDE.md`, **when** I switch to `ui/`,
  **then** the list includes those instructions. I can see the UI agent under discovery
  and an agent from a sibling folder stays out of the preview.

**Related** [Inspect a launch folder](../user-journeys/20261219-inspect-a-launch-folder.md) and
[Claude Code startup preview](../prd/20261219-claude-code-startup-preview.md).

**Verified by** [Startup browser tests](../../tests/e2e/claude-startup.spec.ts).
