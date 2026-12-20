# Architecture decision records

**Perspective** · Engineering

## Why did we choose this technical approach?

Each ADR explains one technical choice, the alternatives considered, and the consequences.
Follow the [record conventions](../README.md#how-to-add-a-record). Start a decision as **Proposed**.
Record the date and outcome when it is accepted or rejected. If an accepted decision changes, add a
successor and link the two records using **Supersedes** and **Superseded by**.

The proposals dated 2026-12-20 describe behavior already in the product. Reviewers can accept or
revise the rationale independently of the implementation.

| Decision | Status | Technology radar | What the record explains |
| --- | --- | --- | --- |
| [Clean prompt Markdown](20261201-clean-prompt-markdown.md) | Accepted · 2026-12-01 | ADOPT | Why Markdown and its adjacent JSON design file must travel together. |
| [Trusted npm publication](20261202-npm-trusted-publishing.md) | Proposed · 2026-12-02 | ADOPT | Why the release workflow should authenticate to npm with OIDC and how to recover a failed publication. |
| [Import into a separate project](20261220-startup-copies.md) | Proposed · 2026-12-20 | — | Keep an imported setup editable without changing the source checkout. |
| [Keep checkout mappings local](20261220-local-mappings.md) | Proposed · 2026-12-20 | — | Resolve shared source paths against checkouts on the current computer. |
| [Apply a reviewed refresh against a known baseline](20261220-reviewed-refresh.md) | Proposed · 2026-12-20 | — | Protect drafts from stale source selections and make a recent refresh reversible. |
| [Represent loading plans as project data](20261220-declared-plans.md) | Proposed · 2026-12-20 | — | Distinguish a declared transfer from an observed execution. |
| [Run control commands in the selected editor](20261220-editor-command-routing.md) | Proposed · 2026-12-20 | — | Keep client operations consistent with the document and drafts in the active tab. |
