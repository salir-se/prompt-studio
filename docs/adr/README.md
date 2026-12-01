# Architecture decisions

## Index

- [ADR-001: Store prompt designs separately from Markdown](001-clean-prompt-markdown.md) — Accepted, 2026-12-01.

- [ADR-002: Use OIDC for npm release publication](002-npm-trusted-publishing.md) — Proposed, 2026-12-02.

## Technology radar

| Decision | Technology | Ring |
|---|---|---|
| ADR-001 | Adjacent JSON design files | ADOPT |
| ADR-002 | npm trusted publishing with OIDC | ADOPT |

## Decision summary

In the context of interoperable prompt files, facing the need to copy Markdown directly into an agent, we
store designs in adjacent JSON files to preserve clean prompt text, accepting that the pair must travel together.

For npm releases, use GitHub Actions OIDC to eliminate stored publish credentials and Docker coupling, accepting
a one-time maintainer setup and a provenance limitation when recovering older tags.

## Dependency graph

```text
ADR-001: Clean prompt Markdown + separate design JSON
ADR-002: Independent npm OIDC publication
```
