# ADR · Represent loading plans as project data

**Status** Proposed · 2026-12-20

**Related** [Loading plans](../prd/20261219-loading-plans.md) and [File effects in context](../prd/20261219-context-effects.md)

## Context

One skill can contribute a description to a parent session and its full instructions to a
delegated reviewer. A hook can run without sending its source to either model.

## Proposal

Save ordered steps, conditional branches and per-file effects in the project graph. Record
the intended context, trigger and optional run reference. Recording an effect never executes
a hook or makes its source another prompt.

## Alternatives and consequences

A flat file list loses order and destination. Executing a plan to infer the graph would require
the host environment and could change it. A declared plan works offline, but reviewers need
independent evidence to claim that a transfer occurred.

**Verified by** [file effects without file reads](../../tests/e2e/context-effects.spec.ts)
and [graph editing checks](../../src/prompt-repo/context-graph.test.ts).
