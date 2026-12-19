# ADR-001: Store prompt designs separately from Markdown

**Date**: 2026-12-01
**Status**: Accepted
**Technology Radar**: ADOPT
**Supersedes**: None
**Superseded by**: None

## Context and Problem Statement

Prompt Studio previously appended a Base64-encoded design and configuration comment to authored prompt and
skill Markdown. This kept the design with the prompt, but copying a file into an LLM agent also copied Studio
metadata. The user requires Markdown to be a clean prompt that can be copied without editing.

Design contracts, workflows and verification profiles must survive saves, Git restores, exports and reopening
projects. Existing embedded designs must remain recoverable without changing a person's source checkout.

## Decision Drivers

- **Copyability**: Markdown contains only the prompt intended for the agent.
- **Preservation**: Existing contracts, profiles, configuration and source bytes survive migration.
- **Versioning**: Prompt and design changes belong to the same Git version.
- **Interoperability**: External tools can read and write ordinary UTF-8 JSON.
- **Locality**: A prompt's metadata has a predictable location beside the prompt.

## Considered Options

### Option 1: Adjacent JSON design file (Chosen)

- **Pros**: Clean Markdown, readable metadata, predictable pairing for prompts and skills.
- **Cons**: Copying or renaming a designed prompt requires keeping two files together.

### Option 2: Embedded Markdown comment

- **Pros**: One file carries the complete document and design through Git and copying.
- **Cons**: Violates the requirement that the Markdown itself be ready for an agent.

### Option 3: One project-wide design registry

- **Pros**: Clean Markdown and one place to inspect all metadata.
- **Cons**: Couples unrelated prompt edits and makes moving an individual design less direct.

## Decision

We will store prompt text unchanged in Markdown and store `{ design, configuration }` as plain JSON in an
adjacent file. Replace the final `.md` with `.design.json`: `prompts/example.md` pairs with
`prompts/example.design.json`, and `skills/example/SKILL.md` pairs with `skills/example/SKILL.design.json`.
The design retains the existing `salir-prompt-design@1` schema. Shared variables and tools remain in
`.prompt-studio/project.json`.

The repository API transports design JSON separately from prompt text and saves both files in the same project
mutation. Reopening and verification read the paired file. Document history includes metadata-only changes;
restoring a Markdown document also restores its design from that commit, removing a newer sidecar when the
selected version has no design.

Studio reads valid legacy trailing comments for migration and historical comparisons. Opening or exporting
an old project separates its files in Studio's isolated copy. Invalid or conflicting metadata produces an
error; migration must not silently erase it. No writer appends a design comment to Markdown.

## Consequences

### Positive Consequences

- Markdown can be copied directly into an agent without removing Studio metadata.
- External tools can inspect and edit design JSON without decoding it.
- Prompt and design remain together in saves, archives and Git versions.

### Negative Consequences

- Users and tools must move or rename the Markdown and its sidecar together.
- Older Studio versions cannot load the separate design format.

### Neutral Consequences

- Legacy commits retain their original bytes; restored versions are written in the new layout.
- Runtime values and credentials remain outside authored prompt and design files.

## Implementation Requirements

### Immediate Tasks

- [x] Separate writers, loaders, verification, examples and documentation.
- [x] Preserve legacy metadata and include sidecars in history, restores and export/import.
- [x] Add regression coverage for clean Markdown, migration and preservation.

### Future Considerations

Any future prompt rename operation must move its paired design file and update identities together.

## Related Decisions

This standalone repository has no earlier ADR collection. The existing design schema is retained.

## References

- [PRD-001 · Reasoning notes](../prd/001-reasoning-notes.md)
- [Prompt design principles and compatibility](../prompt-design-principles.md)
- [Design files and legacy reader](../../src/prompt-repo/workspace-document.ts)
- [Repository persistence](../../src/prompt-repo/memory-project.ts)

---

Prompt Markdown is agent input; Studio design metadata lives in a separate JSON file.
