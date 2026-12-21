# US · Import a reviewed plan

**Status** Implemented

As a developer, I want to copy a reviewed setup into a new project or one instruction into my current project so I can edit it safely.

## Acceptance examples

- **Given** a project with an existing loading sequence, **when** I choose one Claude Code rule
  in **Add existing**, save it and reload, **then** the new prompt retains its source path and
  the original prompts, loading sequence and checkout are unchanged.
- **Given** a draft with a link to a guide, **when** I follow a second link from the guide and
  use browser Back twice, **then** I return to my draft. Forward reopens the guide.
  A copied link opens the linked heading in another tab without sharing my draft text.

- **Given** a prompt with an eligible `@path` import and a Markdown link to a tracked guide,
  **when** I import the project, **then** Graph opens an editable copy of the import and lets me
  preview the guide at the linked heading without changing the project.
- **Given** a guide preview, **when** I import the file, edit it and reload, **then** I see my
  changes in Studio and the original guide stays unchanged.
- **Given** a graph of linked files, **when** I choose Radial and inspect a node, **then** the root
  starts at the upper left and opening the inspector preserves my zoom.
- **Given** a preview with a root prompt and a skill, **when** I import it, **then** the new project has
  a different identity and retains the skill as a conditional branch.
- **Given** a preview that excludes local instructions, **when** a client adds `CLAUDE.local.md` to the
  submitted paths, **then** Studio rejects the changed selection and asks for another preview.
- **Given** a local checkout, **when** I select a nested launch folder, **then** the preview still
  identifies the project root and shows the selected folder separately.
- **Given** a browser address that Studio rejects, **when** I try to import, **then** I can see
  why the request failed, how to recover and how to copy a report without sharing local paths,
  prompt text or credentials. The preview stays open.

**Requirement** [Import a Claude Code setup](../prd/20261219-startup-import.md).

## Related journeys

- [Import a local setup](../user-journeys/20261219-import-a-local-setup.md)

## Verified by

- [tests/e2e/adopt-startup.spec.ts](../../tests/e2e/adopt-startup.spec.ts)

- [tests/e2e/startup-control.spec.ts](../../tests/e2e/startup-control.spec.ts)
- [tests/e2e/claude-startup.spec.ts](../../tests/e2e/claude-startup.spec.ts)
- [tests/e2e/graph-drag.spec.ts](../../tests/e2e/graph-drag.spec.ts)
