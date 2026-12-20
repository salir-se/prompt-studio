# ADR · Run control commands in the selected editor

**Status** Proposed · 2026-12-20

**Related** [Live editor control](../prd/20261219-live-editor-control.md)

## Context

The CLI and MCP can target an editor with pending work that the saved project cannot show.
Two tabs may also have different documents selected.

## Proposal

Use the [control gateway](../remote-control.md) to route commands to a connected tab. Let the
editor apply the operation through its workspace handlers and return the result. Check project
identity and revision for plan edits. Block a project switch that would lose a pending draft.

## Alternatives and consequences

Writing directly to storage would bypass the editor’s pending state. Separate implementations
in each client would duplicate draft and revision checks. Tab execution requires a connected,
ready editor. Clients must wait for readiness after a switch and handle stale revisions.

**Verified by** [the CLI and MCP workflow](../../tests/e2e/startup-control.spec.ts).
See the [workspace handlers](../../src/control/workspace-commands.ts).
