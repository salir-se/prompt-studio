# Architecture decisions

## Index

- [ADR-001: Store prompt designs separately from Markdown](001-clean-prompt-markdown.md) — Accepted, 2026-12-01.

## Technology radar

| Decision | Technology | Ring |
|---|---|---|
| ADR-001 | Adjacent JSON design files | ADOPT |

## Decision summary

In the context of interoperable prompt files, facing the need to copy Markdown directly into an agent, we
store designs in adjacent JSON files to preserve clean prompt text, accepting that the pair must travel together.

## Dependency graph

```text
ADR-001: Clean prompt Markdown + separate design JSON
```
