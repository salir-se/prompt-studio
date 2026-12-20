# ADR · Import into a separate project

**Status** Proposed · 2026-12-20

**Related** [Import a Claude Code setup](../prd/20261219-startup-import.md)

## Context

A checkout may contain instructions that apply only to the current machine. An author also
needs to experiment with ordering and text without affecting the next launch from that checkout.

## Proposal

Create a separate project from the reviewed set of eligible Markdown files. Recompute the plan
before import. Keep the original relative paths as source references even when two documents need
different names in Studio. Exclude local instructions and keep the original project available.

## Alternatives and consequences

Editing in place would expose unfinished edits to other tools. A read-only preview would prevent
experiments. An independent copy allows edits and recovery, but later changes require an explicit
[refresh](20261220-reviewed-refresh.md). Relative references still use their original spelling.

**Verified by** [import and reload](../../tests/e2e/claude-startup.spec.ts) and
[selection and source checks](../../server/claude-startup.test.ts).
