# US · Import a reviewed plan

**Status** Implemented

As a developer, I want to turn the preview into an editable project so I can work safely on a copy.

## Acceptance examples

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

- [tests/e2e/startup-control.spec.ts](../../tests/e2e/startup-control.spec.ts)
- [tests/e2e/claude-startup.spec.ts](../../tests/e2e/claude-startup.spec.ts)
