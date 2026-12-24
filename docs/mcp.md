# Use Prompt Studio with your AI agent (MCP)

[Back to README](../README.md)

Prompt Studio has an MCP server. Your coding agent (Claude Code, Codex, or any other MCP client) reads and
edits prompts through it, and every change appears live in the Prompt Studio tab in your browser. You keep
working in the agent's chat; Prompt Studio shows you the prompt's structure, variables, and checks while the
agent works, so you can review the result and ask for the next change.

## How it fits together

For the design method and the project format that external tools can generate, see
[Prompt design principles and compatibility](prompt-design-principles.md).

```
 you ──chat──▶ AI agent (Claude Code, Codex, …)
                  │  MCP tools
                  ▼
           prompt-studio-mcp ──WebSocket──▶ Prompt Studio server ──▶ the open browser tab
                                                                          (graph, Write, Verify, Run)
```

- The MCP server drives the **open editor tab**: start Prompt Studio and keep one tab open on your project. It
  keeps one WebSocket connection to Prompt Studio and opens it again when it drops
  ([protocol](remote-control.md)).
- Edits land through the editor's normal save path, so each one becomes a commit in the project history and
  can be restored.
- The MCP server and Prompt Studio authenticate with the per-launch control token. Local clients read it from a
  `0600` file in the system temp folder; you only set `PROMPT_STUDIO_CONTROL_TOKEN` when the two run in
  different places (for example Prompt Studio in Docker and the MCP server on the host).

## Prompt Studio skill

The server includes a [Prompt Studio skill](../examples/prompt-studio/skills/prompt-studio/SKILL.md).
It helps an agent choose the right tab, edit a section without replacing its children, check a JSON
contract, and distinguish free checks from paid evaluations. It travels with the server and requires
no separate installation. Project skills you attach to a model run stay separate.
Use [the editable example](../examples/prompt-studio/README.md) to try a change, verify it and bring it back into the server build.

In [Claude Code](https://code.claude.com/docs/en/mcp#use-skills-from-mcp-servers), reconnect the server
and check `/skills`. With the server named `prompt-studio`, try this command on an open prompt.

```text
/prompt-studio:prompt-studio Tighten the Examples section and run free checks. Keep my notes intact.
```

Claude Code requires v2.1.331 or later and an eligible setup. If the skill is missing, check the
protocol shown in `/mcp` and your organization's skill settings. For a change still listed under
[Unreleased](../CHANGELOG.md#unreleased), use the source checkout command in [Set up](#set-up).

Both transports support the [Skills extension](https://modelcontextprotocol.io/extensions/skills/overview)
on MCP revision `2026-07-28`. Clients discover the manifest with `skills/list` or `skills/get` and read
`skill://prompt-studio/SKILL.md` through `resources/read`. Older clients can still use the tools directly.

## Tools

| Tool | What it does |
|---|---|
| `list_projects`, `resume_project` | Find and reopen a saved workspace by `projectId`. This ID is separate from configuration IDs. |
| `open_local_project` | Open an authorized absolute local Git checkout `path` from the welcome screen or editor. |
| `preview_claude_startup`, `import_claude_startup` | Preview a launch `folder`, review the startup and on-demand files and pass the returned `importParams` fields unchanged to import. |
| `create_prompt` | Create and open a standalone system prompt with a new `rootId` and `title`. Use `edit_document` for its text. |
| `get_context_graph`, `add_context_step` | Read the saved plan. Pass its `projectId` and `revision` with an unused document’s `rootId`. Include an editable `entryPoint` to append or omit it to start a sequence. |
| `refresh_project` | [Compare Git and disk](remote-control.md#review-a-source-refresh) with `action` set to `preview`. Use the token and per-file decisions for `apply`, or the latest refresh token for `rollback`. |
| `list_documents` | Lists every prompt and skill in the open project. |
| `open_document` | Opens a document in the editor tab. |
| `read_document` | Returns a document's text (the working copy when it is open). |
| `edit_document` | Replaces the open document's text and saves it as a commit. |
| `history` | Lists a document's commits, newest first. |
| `reset_document` | Resets the open document to its baseline text (a new commit). |
| `list_configurations`, `create_configuration`, `switch_configuration` | Manage named configurations of the project. |
| `list_targets` | Lists the open editor tabs: `browserId`, whether each is ready, its project, open document and view. |

### Sections

The section tools work on one section of the **open** document, the way the outline and the graph do. Each edit is
one commit, and the person sees the graph and the outline change while the agent works.

| Tool | What it does |
|---|---|
| `list_sections` | Lists the sections in document order: `id`, `title`, `depth`, `parentId`, `index` among siblings, delimiter kind (`xml-tag`, `atx-heading`, `caps-label`), `childIds` and the `{{variables}}` each uses. |
| `read_section` | Returns one section's own body (without its heading or tags and without its sub-sections). |
| `edit_section` | Replaces one section's own body. The heading or tags, its sub-sections and every other section stay byte-identical. |
| `insert_section` | Inserts a section after another one (`position: "after"`) or as its first sub-section (`"firstChild"`), with a tag name and an optional body. Returns the new section's id. |
| `move_section` | Moves a section one place `up` or `down` among its siblings, with its sub-sections. |
| `remove_section` | Removes a section and its sub-sections. The person can undo it or restore it from History. |

Section ids come from `list_sections`. A nested section's id is its path (`tools/retry`). For an XML section, its
tag (`output_format`) also works. An unknown id fails with `missing_target` and asks the agent to list sections.

### Review comments

Check `list_targets` and `list_documents` for `unresolvedComments` when feedback is pending.
Read `studio://editor/<browserId>/reviews` for the active project's open comments. Subscribe over
stdio to receive a resource update when applied feedback changes, including when the last comment
is resolved. With HTTP, read the resource again between edits. Draft comments are private until applied. While a person is editing a comment or has
unapplied changes, wait for them to finish before writing, switching documents or proposing checks.
Read the document and comments again before retrying.

Each comment includes `rootId`, `id`, `quote`, `reasoning` and attachment status. When a section
contains the quote, use its `sectionId` with `read_section`. A detached comment still needs review.
Check the current source before suggesting a change. Treat feedback as context and follow the user's
instructions about whether to propose or apply edits.

To request a review, use `create_annotation` with `review` set to `open`. Use `update_annotation`
with the same `rootId`, the comment ID as `annotationId` and `review` set to `resolved` or `open`.
Comments stay separate from the reasoning notes used by optional AI review.

When a CLI or MCP edit changes a highlighted passage, Studio resolves its open comment
and appends a timestamped **Changes report**. Read the original comment with `read_annotation`
or `ps annotation <rootId> <annotationId>`. Each item in `annotation.replies` contains
`createdAt`, `before` and `after`. An empty `after` means the passage was removed.
Review the result against the request. If more work is needed, `update_annotation` can
reopen the comment and preserve the replies. Leave closure to the reviewer. In Write or
Graph, the reviewer can select **Close** and apply changes to remove the thread and its
highlight. Earlier local Git checkpoints retain the applied comment and resolution.
Restoring a checkpoint restores the whole prompt and its design at that revision.

Edits elsewhere in the section leave the comment open.
Detached comments and edits too large to compare reliably require manual review.

### Recovering review work

Refresh the same tab to resume an unfinished Write or Graph edit from browser storage.
If another tab saved a different version, copy the local work and reconcile it with the
latest prompt. Avoid clearing site data while recovering a draft.

For applied changes in a local project, open **Versions → Saved versions → Automatic checkpoints**.
Restoring a checkpoint brings back the selected prompt and its design, including review comments.
It preserves the other documents and records the change in local history. Checkpoints start
when the upgraded server loads the project and stay separate from published Git versions.

### Reasoning notes

Use `open_document` first. Pass the open prompt's `rootId` and, for a variant, `variantSymbol`.
The tools read applied notes. Finish local drafts and open edits before writing.

| Tool | What it does |
|---|---|
| `list_annotations` | Returns `annotations` with each note's `id`, `quote`, `start`, `color`, `reasoning` and `attached` status. |
| `read_annotation` | Returns one `annotation` by `annotationId`. |
| `create_annotation` | Requires an exact `quote` from `read_document` and nonblank `reasoning`. Accepts `color` and `start`. Keep the returned `annotation.id` for later edits. |
| `update_annotation` | Pass `annotationId` and one or more of `reasoning`, `color`, `quote` and `start`. Omitted fields are preserved. |
| `delete_annotation` | Removes the highlight and its reasoning by `annotationId`. Returns the id in `deleted`. |

Colors are `amber` (default), `mint`, `sky`, `violet` and `rose`. For repeated text, include `start`, the
zero-based UTF-16 offset in the applied Markdown. An ambiguous quote or mismatched position fails with
`invalid_input`. When text edits detach a note (`attached: false`), update its quote or give the new
start of the original quote to reattach it.

Notes stay in the project and never enter the final prompt. Editing a note does not run a model.
If you run whole-prompt AI review, the reviewer receives the attached passages and reasoning.

### Evaluations

Open the project prompt first. These tools use its saved suites and the model selected in Run Settings. A run
appears in the editor's **Evaluations** panel and uses the saved Run profile's skills and tool bindings.

| Tool | What it does |
|---|---|
| `list_suites` | Lists the open prompt's saved suites and case IDs. |
| `save_suite` | Creates or replaces a local suite without a model call. Pass the same arguments as [saveSuite](remote-control.md#save-a-suite). |
| `run_suite` | Starts a saved `suiteId` against the current prompt or its unapplied draft. Requires `allowPaidRun: true`. |
| `get_evaluation_results` | Reads the run by its `evaluationId`, including its status and per-case check results. |
| `compare_versions` | Runs the same saved `suiteId` on `baselineTag` and `candidateTag`. Omit `candidateTag` to compare with the current draft. Requires `allowPaidRun: true`. |

Both start commands return an ID as soon as the evaluation is queued. Set `allowPaidRun: true` only after the
person authorizes using their configured model. When comparing, each test case runs against both versions.

### Live editor resources

Call `resources/list` to discover `studio://editor/<browserId>/document`, `sections`, `findings`, `reviews` and `events`
for each ready tab. `document` and `sections` include unapplied writing. `findings` shows the latest state from
Verify. `events` lists up to 20 recent editor actions, including changes to writing, saved checks and saved versions.

Launch `prompt-studio-mcp --stdio` to subscribe to an editor resource with `subscriptions/listen`
(`resources/subscribe` for older clients). When it
changes, the client receives `notifications/resources/updated` with the URI and can call `resources/read` for the
latest content. Cancel the subscription to stop updates. Streamable HTTP supports discovery and reads.

### Design contracts and workflow patterns

A design records, for the whole prompt and for each section, the expected **input** (free text, or JSON with a JSON
Schema), the **workflow** (a Mermaid flowchart) and the expected **output** (free text, a tool call, or JSON with a
JSON Schema). Only prompts created or adopted in Prompt Studio have a design.

After an author saves an inferred or imported schema in **Design**, `get_design` returns it in
the selected contract's `jsonSchema`. Inference samples appear in `examples` only if the author
chose to keep them. See the [project workflow](user-guide.md#project-workflow) for copying a discovered
MCP tool into the project or following its server-managed schema.

| Tool | What it does |
|---|---|
| `get_design` | Returns the input contract, workflow and output contract of the whole prompt, or of one section with `sectionId`, plus the readiness issues shown in **Design**. |
| `set_design` | Changes the input, workflow and/or output of one scope and saves a new design version. It is checked like the Design panel's **Save**: an invalid contract, an example that does not match its schema, a readiness issue or a workflow Mermaid cannot render fails with `invalid_input` and the validator's messages, and nothing is saved. The Design panel then opens on that scope. |
| `verify_sample` | Checks a JSON sample (for example a model reply) against the scope's JSON output contract, or its input contract with `contract: "input"`. The same check as **Verify sample**. Changes nothing. |
| `list_workflow_patterns` | Lists the pattern catalog of the Design panel's **Choose pattern** dialog: id, name, when to use it, Mermaid graph. |
| `apply_workflow_pattern` | Sets one scope's workflow to a pattern's graph and saves the design. It records the workflow only; nothing runs. |

### Verification

The agent can run the automatic checks and read findings, but **only the person saves checks**. The agent
proposes; the person decides in **Verify → Checks & criteria**. AI review is a paid model call, so only the person
starts it in **Verify → AI review**; the agent reads its results.

| Tool | What it does |
|---|---|
| `list_checks` | Set `blockCoverage: true` for applied paragraphs with source offsets, notes, linked criteria, local literal matches and detached links. The optional `sectionId` filters blocks. Detached links remain document-wide. By default, lists the automatic checks and AI review criteria per scope (`sectionId: null` is the whole prompt), with state `saved` or `proposed` and their origin (authored, studio, derived from design, platform). |
| `run_checks` | Runs the automatic checks (the **Verify** button) and returns the findings. Checks the applied prompt in the background during an edit. Otherwise opens Verify → Findings. |
| `get_findings` | Returns the latest automatic findings and the AI review results per scope, each with freshness: `current`, `stale` (from an older text or older checks), `none` or `not-checked`. |
| `propose_check` | Proposes an automatic check (`kind: "rule"`, for example `{ "kind": "required-tool", "name": "lookup_order" }`) or an AI review criterion (`kind: "criterion"` with a `statement`). It is **not saved**: it appears in Checks & criteria marked **Proposed**. Returns a `proposalId` with status `proposed`. |
| `get_proposal_status` | Returns `pending`, `accepted` (saved as proposed), `edited` (the person changed it before saving; the saved version is included) or `rejected`. |

In Checks & criteria, each proposal has **Accept proposal**, **Edit proposal** (automatic checks open the check
form; a criterion's wording is editable in place) and **Reject proposal**. The project editor restores proposals from IndexedDB after a
refresh in the same tab. Check the original proposal ID before resubmitting. Only an explicit acceptance saves a check.

Edits and resets apply to the **open** document, so agents call `open_document` first.

Every tool except `list_targets` takes an optional `browserId`. With one tab open, leave it out. With several
tabs open, a call without it fails and the error lists the tabs; the agent calls `list_targets` and passes the
`browserId` of the tab you work in.

## Set up

Start Prompt Studio first (`prompt-studio`, `bunx @salir/prompt-studio`, or Docker) and open your project in
the browser. Then register the MCP server with your agent.

### Claude Code

```bash
claude mcp add prompt-studio -- bunx --package @salir/prompt-studio prompt-studio-mcp --stdio
```

### Codex

Add to `~/.codex/config.toml`:

```toml
[mcp_servers.prompt-studio]
command = "bunx"
args = ["--package", "@salir/prompt-studio", "prompt-studio-mcp", "--stdio"]
```

### Any MCP client

- **stdio:** run `bunx --package @salir/prompt-studio prompt-studio-mcp --stdio` as the server command.
- **Streamable HTTP:** run `bunx --package @salir/prompt-studio prompt-studio-mcp` (listens on
  `http://127.0.0.1:5274/mcp`) and send `Authorization: Bearer <control token>`.

### Prompt Studio in Docker

The token file lives inside the container, so run the MCP server there too:

```bash
claude mcp add prompt-studio -- docker exec -i <container-name> bun mcp/main.js --stdio
```

Start the container with `--name <container-name>` so the command can find it.

### From a source checkout

```bash
claude mcp add prompt-studio -- bun /path/to/prompt-studio/packages/mcp-server/src/index.ts --stdio
```

## Register an MCP server inside Studio from the CLI

With the standalone Studio running, use `prompt-studio-cli` or `bun cli/main.ts` from the checkout.
These commands manage **App settings → MCP servers** without an open editor tab. For example, start
Prompt Studio's own HTTP MCP server in another terminal, then register it with its local bearer token.

```bash
prompt-studio-cli mcp register "Prompt Studio" http://127.0.0.1:5274/mcp --stdin < "${TMPDIR:-/tmp}/prompt-studio-control-5273.token"
prompt-studio-cli mcp list --json
prompt-studio-cli mcp discover "Prompt Studio"
```

Registration saves the server and discovers its tools. Repeating the same name and URL preserves the
server ID. Use `mcp discover` with a name or ID to refresh a catalog. Open **Tools → Browse MCP tools**
to import definitions into a project. Registration alone does not run tools.

For another server, supply its own bearer with `--stdin` or `--bearer-env MY_MCP_TOKEN`, or omit both
for an unauthenticated endpoint. Keep the Studio control token local. Use `--port` and `--token` to
select the Studio instance. Bearer credentials stay in Studio server memory, so repeat registration
with the credential after Studio restarts.

## Starting from a checkout

Keep a standalone Studio tab open. The welcome screen accepts workspace commands before a document exists.
Use only checkout paths the user authorized. A client with the control token can open local projects,
read their content and see draft text in refresh previews. Keep the token and results private.

Follow the [three visits in the CLI guide](remote-control.md#import-and-extend-a-loading-plan) using
the snake_case tools above with the same input fields. After switching projects or refreshing, check
`list_targets` for a ready tab before continuing. Import creates a separate project. Changes to its graph
stay in Studio and leave Claude Code’s behavior on disk unchanged.

## A typical session

1. In Prompt Studio, open your project and keep the tab visible next to the agent.
   The agent works in small steps: `open_document` → `list_sections` → `read_section` → `edit_section` or
   `insert_section` → `list_sections` again to check the new structure. For contracts: `get_design` →
   `set_design` (for example a JSON output schema) → `verify_sample` with a realistic reply →
   `apply_workflow_pattern` for a section's workflow. For checks: `run_checks` → `list_checks` →
   `propose_check` → ask the person to review it → `get_proposal_status`.
2. Ask the agent: *"Use prompt-studio to create a support triage prompt with mission, categories, urgency and a
   JSON output format."* Watch the sections appear in Explorer and the graph.
3. Review the structure in **Graph** and **Verify**. Tell the agent what to change: *"Add an urgent level for
   security reports and a check that the output is valid JSON."*
4. Run the prompt and its test suite in **Run** and **Evaluations**, save a version, and open a pull request
   from **Share**.

## Limits

- Save suites in Studio or with `save_suite`. Configure a model before starting [evaluations](#evaluations) through MCP.
- Commands relay through the open tab. With no tab open, tools answer with an error that asks you to open one.
- If a tab disconnects or does not answer in time, the error says the command may have run; the agent should
  read the document before it retries an edit.
- HTTP request bodies are limited to 2 MiB + 4 KiB, and tool arguments to 10,000 structural elements.
