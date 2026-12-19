# Architecture decision records

**Perspective** · Engineering

## Why did we choose this technical approach?

Each ADR explains one technical choice, the alternatives considered, and the consequences.
Follow the [record conventions](../README.md#how-to-add-a-record). Start a decision as **Proposed**.
Record the date and outcome when it is accepted or rejected. If an accepted decision changes, add a
successor and link the two records using **Supersedes** and **Superseded by**.

| Decision | Status | Technology radar | What the record explains |
| --- | --- | --- | --- |
| [Clean prompt Markdown](20261201-clean-prompt-markdown.md) | Accepted · 2026-12-01 | ADOPT | Why Markdown and its adjacent JSON design file must travel together. |
| [Trusted npm publication](20261202-npm-trusted-publishing.md) | Proposed · 2026-12-02 | ADOPT | Why the release workflow should authenticate to npm with OIDC and how to recover a failed publication. |
