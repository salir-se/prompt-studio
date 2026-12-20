# PRD · Document discovery

**Status** Implemented

Maintainers working with repeated titles need to distinguish documents and confirm where a working copy
came from.

## Scope and success criteria

- Respect declared group order across prompts and skills. Show remaining documents even when the group
  definition omits them.
- Search document, design and source paths. Offer copyable paths in the chosen format when a path can be
  resolved.

## Risks and boundaries

An unavailable source mapping cannot supply a reliable local path. Showing or copying a path must leave
document contents untouched.

**Related decision** [Keep checkout mappings local](../adr/20261220-local-mappings.md) (proposed).

## Delivery

- [Find the source of a document](../user-stories/20261219-find-a-source-file.md)
- [Follow project order](../user-stories/20261219-follow-project-order.md)

## Implementation

- [src/hooks/use-history-boot.ts](../../src/hooks/use-history-boot.ts)
- [src/components/Sidebar.tsx](../../src/components/Sidebar.tsx)
- [src/components/DocumentPaths.tsx](../../src/components/DocumentPaths.tsx)
- [src/prompt-repo/document-paths.ts](../../src/prompt-repo/document-paths.ts)
