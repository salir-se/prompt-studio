# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.6.0] - 2026-12-24

### Added

- [Edit JSON schemas in Design and Project Tools](docs/user-guide.md#project-workflow). Infer a contract from samples, edit nested fields on the canvas and check examples as you work. Import or export a schema and inspect schemas from MCP tools.
- [Highlight fenced code in rendered Markdown](docs/user-guide.md#code-highlighting-in-markdown), including scripts, configuration, CSV columns and diff additions and deletions. Copy code, wrap lines, show line numbers or expand long examples.
- [Inspect files linked from Claude Code instructions](docs/user-guide.md#files-and-recovery) in the original checkout and import editable copies on demand. Studio automatically copies eligible `@path` imports.
- Switch between Columns and Radial in the Graph toolbar. Collapse all sections to group related file links and expand individual groups to inspect them.
- Hover over a highlighted source heading or focus it with Tab to see the line number and where the link came from.
- Switch between Raw and Rendered in referenced Markdown files to read a source document or preview unsaved edits.
- Follow Markdown links in place, use browser Back and Forward, and copy a link to a file and heading.
- Add one instruction from the Claude Code loading sequence to the current project through **Add existing**.
- Resize Explorer, Graph details and side panels by dragging a divider or using the arrow keys. Studio remembers widths in this browser.
- Retry failed file previews and copy a diagnostic report that excludes project paths and file content.
- Focus the Context graph on one sequence. Inspect incoming triggers, learn how Studio suggests a plan and see where it saves changes. ([#84](https://github.com/salir-se/prompt-studio/pull/84), [#86](https://github.com/salir-se/prompt-studio/pull/86), [#88](https://github.com/salir-se/prompt-studio/pull/88))
- Return to the selected sequence with browser Back or open the Context graph from a direct link. ([#89](https://github.com/salir-se/prompt-studio/pull/89))
- [Preview Claude Code startup](docs/user-guide.md#preview-claude-code-startup) for a launch folder and import the selected setup as a separate editable project. The original checkout stays intact. ([#90](https://github.com/salir-se/prompt-studio/pull/90), [#93](https://github.com/salir-se/prompt-studio/pull/93))
- Compare committed and uncommitted changes in an imported Claude Code project with **Your prompts → Project → Refresh from Git and disk**. Choose a version or merge each document. ([#94](https://github.com/salir-se/prompt-studio/pull/94))
- Use the [CLI or MCP](docs/remote-control.md#import-and-extend-a-loading-plan) to import a startup plan, resume a project, create prompts, extend a sequence and review or roll back a refresh. ([#96](https://github.com/salir-se/prompt-studio/pull/96))
- Preview committed source changes against Studio drafts in **Your prompts → Project → Refresh from Git** or the CLI. Review paragraph and dependency changes, apply explicit decisions and roll back the latest refresh.
- Add inert file effects to the context graph. Filter host activity, parent context, delegated context and disabled steps without creating extra prompts.
- Map source prefixes to sibling Git checkouts in **Files on disk → Local checkout → Source folders**. Unresolved references stay visible, and folder mappings stay on this computer.

### Fixed

- Keep the Markdown draft open when pressing Escape immediately after returning to a linked file with Back.
- Local links in rendered prompts open a file preview in Studio, with an import option for eligible checkout files.
- Mermaid diagrams now match the light and dark workspace themes.
- Close node details, source previews and referenced file editors with **×** in the upper-right corner.
- Keep the chosen zoom when inspecting graph nodes and resolve links with headings relative to the original document after import.
- Show the local project root and explain blocked [Claude Code startup imports](docs/user-guide.md#preview-claude-code-startup) with recovery steps and copyable error details.
- Discover agents in the selected launch folder and its ancestors, exclude sibling agents and preserve delegated branches on import. ([#98](https://github.com/salir-se/prompt-studio/pull/98))
- Keep soft-wrapped acronyms in their Markdown section and resolve adjacent label sections separately in paragraph coverage.

## [1.5.0] - 2026-12-17

### Added

- Design the loading order of prompts, skills and Markdown files in the [Context graph](docs/user-guide.md#trace-how-a-project-loads-documents). Review suggestions from Claude Code project files, reorder steps and save the plan with your project.
- Group prompts and skills together in Explorer, set their order in the project and search by file path.
- Select a section in Graph to preview its notes and review comments.
- See which paragraphs have a rationale and verification criteria. Find uncovered paragraphs, changed text and detached links in Verify, the CLI and MCP.
- Create and update evaluation suites through the CLI and MCP. Review and share selected test cases through Git without running a model.
- Try a pull request before merging with a [Bun package preview](docs/publishing.md#pull-request-previews) from pkg.pr.new.

### Changed

- Open the Write editor’s **…** menu for Files on disk, Workflow steps and Line numbers. Section and annotation tools stay visible.

### Fixed

- The npm launcher honors an explicit `--manifest` path.
- The Studio icon loads in browser tabs from both the development and packaged servers.

## [1.4.0] - 2026-12-14

### Added

- Format applied Markdown and expand compact JSON, YAML, JavaScript and TypeScript examples in the editor and agent workflows.
- Copy links to documents, sections, notes, panels and dialogs. Type shortcuts such as `#/mcp` and `#/checks` or navigate with Back and Forward.
- Request changes on highlighted passages in Write or Graph. Agents see open comments through the CLI and MCP. Review before-and-after replies and close finished threads.
- Right-click in either editor to use clipboard actions, annotate text or add a review comment.
- Recover drafts after refresh and restore applied prompts, designs and comments from local Git checkpoints.
- Follow MCP definitions individually or in batches and group tool nodes when collapsing the graph.
- Refresh a project tab to resume monitoring agent edits, including the selected document, graph layout, writing draft and pending check proposals.
- Open the five most recent projects with one click. Older projects remain under Other saved projects.
- The Tools panel flags name conflicts with discovered MCP tools and suggests an unused name for imports. Select a graph tool to compare definitions and input schemas in the right panel.
- Model settings show a masked preview of the saved key. Reveal or hide keys entered on this page, and test the selected model connection before or after saving.
- Register an MCP server, refresh its tools and list saved servers from the CLI.
- The MCP server now ships a Prompt Studio skill for editing prompts, designing contracts, adding notes, verifying changes and comparing versions. Compatible clients load it on demand over stdio or HTTP.
- Open the Prompt Studio skill as a separate example project from the welcome screen or Import. Explore its workflow, edit instructions, inspect reasoning notes and try the automatic checks.

## [1.3.0] - 2026-12-13

### Added

- Highlight text in the Markdown editor in five colors and explain why it matters. Hover to read a note or open the Notes sidebar to review them together. Notes stay in the project and out of Preview draft and the final prompt.
- Create, list, read, update, reattach and delete the same notes through MCP and the CLI. Whole-prompt AI review can use attached notes to check whether the instructions serve their intended purpose.
- A standalone publishing guide covering npm OIDC setup, staged approval, release recovery, Docker credentials, and publication verification.

### Changed

- npm releases use trusted publishing (OIDC) on GitHub-hosted runners, independently of Docker publication. An existing tag can be published through a manual recovery run without moving it.

## [1.2.1] - 2026-12-01

### Changed

- The README opens with a YouTube demo link and clickable video preview before the setup instructions.
- Prompt and skill Markdown stays clean for copy/paste. Designs and configuration are stored in adjacent `.design.json` files; legacy embedded metadata migrates in Studio's isolated project copy.
- Bun is the only supported runtime. The npm package `@salir/prompt-studio` now requires Bun 1.4.4 or newer
  (`engines.bun`) and its launchers run under `bun`. Run it with `bunx @salir/prompt-studio`.

### Added

- Standalone prompt design principles and compatibility guide for other tools and projects, linked from the main README.
- MCP agents can list saved suites, opt in to running tests or comparing Git tags, and read per-case results shared with Evaluations (#9).
- MCP clients can read live editor resources and subscribe over stdio to updates for documents, sections, findings, and recent actions (#10).
- Section tools for agents (#6): the MCP tools `list_sections`, `read_section`, `edit_section`, `insert_section`,
  `move_section` and `remove_section`, the matching remote-control commands, and `ps sections`, `ps section`,
  `ps edit-section` and `ps call`. An agent changes one section at a time; every other section stays
  byte-identical, each change is one commit, and the graph updates in the open tab.
- Design tools for agents (#7): `get_design`, `set_design`, `verify_sample`, `list_workflow_patterns` and
  `apply_workflow_pattern`, the matching remote-control commands, and `ps design` and `ps patterns`. A change is
  checked like the Design panel's Save, saved as a new design version, and shown in the Design panel; an invalid
  design fails with `invalid_input` and the validator's messages.
- Verification tools for agents (#8): `list_checks`, `run_checks`, `get_findings`, `propose_check` and
  `get_proposal_status`, the matching remote-control commands, and `ps checks` and `ps findings`. An agent
  proposes a check; it shows as **Proposed** in Verify → Checks & criteria, and only the person accepts, edits or
  rejects it. Findings report whether they are current or stale. AI review stays a person's action.
- A tab can report `invalid_input`, `missing_target` or `not_ready` for its own command failures; the gateway
  relays these codes instead of `command_failed`.
- MCP server (`prompt-studio-mcp`) in the npm package and the Docker image: AI agents such as Claude Code and
  Codex list, read and edit prompts in the open editor tab. Setup: `docs/mcp.md`.
- Remote control over WebSocket (`/__control/ws`, phase 1; `docs/remote-control.md`). The CLI and the MCP server
  now connect over WebSocket by default. With several editor tabs open, choose one: `ps targets` and
  `--target <browserId>`, or the MCP `list_targets` tool and the `browserId` argument on every tool. New
  `ps capabilities`, `--timeout` and `--transport ws|http` flags, stable error codes, and documented exit codes
  (`3` cannot connect, `4` no or ambiguous tab, `5` timeout).
- Getting-started tutorial (`demos/getting-started.demo.ts`) recorded with Argo, and README screenshots.
- Course "Prompt Studio: zero to hero": a written guide (`docs/guides/zero-to-hero.md`), the finished example
  project `examples/order-status` with its empty starting point, and scripts for six episodes (`demos/course`).
- Docker image `ghcr.io/salir-se/prompt-studio` for `linux/amd64` and `linux/arm64`, published with every release.
- The Docker image is also published to Docker Hub as `salirse/prompt-studio` when the release has Docker Hub
  credentials.

### Fixed

- Explorer lists skill documents under Skills in standalone projects and manifest-backed catalogs (#22).
- The npm launcher help describes the current project layout, and `prompt-studio-mcp --help` works without a running editor (#29).
- Graph finding badges now display a space between the count and its label (#20).
- History kept only some commits when edits arrived faster than a commit finished (for example an agent's
  back-to-back edits): commits on both history providers now run one after another.
- The status bar recognizes variables declared in the open prompt's Design (#21).

### Deprecated

- The HTTP and server-sent-events control transport (`POST /__control/command`, `GET /__control/events`,
  `POST /__control/response`). It stays for one release; responses carry a `Deprecation` header. Use
  `ps --transport http` only with an older Studio.

### Security

- The installed app and the standalone server now listen on `127.0.0.1` by default. They previously bound
  `0.0.0.0`, which let other computers on the same network open the editor and read its per-launch token.

## [1.2.0] - First public release

### Added

- Public, Apache-2.0 licensed source release.
- `examples/starter`, a neutral example prompt project.
- Linux x64 binary alongside the macOS and Windows binaries.
- `prompt-studio update` reads `latest.json` from GitHub Releases and verifies the SHA-256 of every download.

### Changed

- The npm package `@salir/prompt-studio` is published publicly on npmjs.
- Run with tools uses a new provider-neutral tool loop (`packages/agent/src/tool-loop.ts`).

### Removed

- The built-in catalog of the original private build. The editor now works only on the project you open.
- The hosted LLM provider of the private build. Bring your own provider API key.
