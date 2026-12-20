# ADR · Keep checkout mappings local

**Status** Proposed · 2026-12-20

**Related** [Document discovery](../prd/20261219-document-discovery.md)

## Context

A source prefix can refer to a sibling repository. Two people may store that repository in
different locations. A file with the same name can also exist in the review project.

## Proposal

Keep relative source references in the project. Store the association between each prefix and
its local checkout in local recovery data. Mark a missing mapped file unavailable and withhold
local copy actions until the file can be verified.

## Alternatives and consequences

Sharing absolute paths would expose one computer’s directory layout and break on another.
Falling back to the review checkout could identify the wrong file. Each computer needs its
own mapping, and moving a checkout requires updating that mapping.

**Verified by** [local recovery and export checks](../../server/prompt-repo.outcome.test.ts) and
[mapping and removal in the editor](../../tests/e2e/document-paths.spec.ts).
