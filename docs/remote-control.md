# Remote control over WebSocket

[Back to README](../README.md)

Prompt Studio can be driven from outside the browser: the `ps` CLI ([docs/cli.md](cli.md)), the MCP server
([docs/mcp.md](mcp.md)) and your own scripts send commands, and an **open editor tab** runs them with the same
handlers its buttons use. This page describes how Prompt Studio adopts the reusable specification "Remote
control of a Web application through a CLI over WebSocket" (requirements RC-01 to RC-40, acceptance tests
AT-01 to AT-20). Phase 1 is implemented; the status table at the end says which items are verified and which
are not implemented yet.

## How it fits together

```
 ps CLI ─┐                                   ┌─▶ editor tab A (browserId tab-…)
 MCP ────┼─ controller ─▶ /__control/ws ─────┤
 script ─┘   (WebSocket)   gateway in the    └─▶ editor tab B
                           Studio server        (browser role, same WebSocket endpoint)
```

- **Endpoint:** `ws://127.0.0.1:<port>/__control/ws` on the Studio server (the dev server and the standalone
  server both serve it; default port `5273`).
- **Roles:** an editor tab connects as `browser`; the CLI, the MCP server and scripts connect as `controller`.
- **Executor:** every Phase 1 command runs in a tab. The gateway validates, routes and relays; it never edits a
  document itself, so the tab's state stays the single source of truth.

## Trust model

| Control | What it does |
|---|---|
| Loopback binding | The Studio listens on `127.0.0.1` by default. Keep it there; the channel can change the open editor. |
| Origin check | An upgrade request whose `Origin` header is present and not one of the Studio's own origins is refused with HTTP 403 before a WebSocket exists. Browsers always send `Origin`, so another web page cannot connect. The CLI and the MCP server send no `Origin`. |
| Token in `hello` | A connection is unauthenticated until its first message, `hello`, carries the control token. It must arrive within 5 seconds (else close `4408`). A wrong token closes the socket with `4401` and no error text. The comparison is timing-safe. |
| Token source | The per-launch token: the editor tab reads it from the page's `studio-token` meta tag; local clients read it from `<tmpdir>/prompt-studio-control-<port>.token` (mode `0600`), or from `PROMPT_STUDIO_CONTROL_TOKEN`, or `--token`. |
| Result ownership | The gateway accepts a command's result only from the tab it routed the command to. A result from another tab is logged and ignored. |
| Logs | The gateway logs event names, ids, actions and error codes. It never logs the token or command parameters. |

## Handshake

The first message on every connection is `hello`:

```json
{ "type": "hello", "role": "controller", "protocolVersions": ["1.0"], "token": "<control token>" }
```

The gateway picks the first version it supports that the peer offers. With no common version it sends an
`error` with code `unsupported_version` and closes with `4426`, before any command can run. Otherwise it
answers `welcome` with the negotiated `protocolVersion`, the command catalog (names, descriptions, JSON Schema
of the parameters, side effects, completion levels) and the limits. `ps capabilities` prints that catalog.

## Target identity

Before editing, confirm the active project, document, and draft in the chosen tab. Preserve any unapplied
work. Prefer a section edit for a local change, then read the text and annotations back from the same
tab to verify the result. See the [CLI](cli.md) and [MCP tools](mcp.md#tools) for the corresponding commands.

- Each editor tab gets a `browserId` (for example `tab-3f2a…`) in its `welcome`.
- The tab keeps the id in `sessionStorage` and asks for it again after a reload (`resumeBrowserId`). The gateway
  grants it only when no live socket holds that id; otherwise the tab gets a new one. A second tab never takes
  over the first tab's id.
- Each tab reports its state: `ready` (its history has loaded), the project id and name, the open document id
  and the active view (`write` or `graph`). It sends `state.update` whenever one of these changes.
- `ps targets` (or the `list_targets` MCP tool) lists the tabs with this state.

**Target selection.** A command may name a tab (`target.browserId`; CLI `--target`; MCP `browserId`).

| Situation | Result |
|---|---|
| Named tab exists and is ready | Runs in that tab. |
| Named tab does not exist | `missing_target` |
| Named tab is still loading | `not_ready` |
| No name, exactly one ready tab | Runs in that tab. |
| No name, more than one ready tab | `ambiguous_target`, with the candidates (browserId, project, document, view). |
| No name, no ready tab | `not_ready` |

## Commands and completion levels

The catalog holds these commands. Every one runs in a tab, through the same functions the tab's buttons use.

| Group | Commands |
|---|---|
| [Workspace and startup](#import-and-extend-a-loading-plan) | `listProjects`, `openLocalProject`, `resumeProject`, `previewClaudeStartup`, `importClaudeStartup` |
| Saved loading plan | `createPrompt`, `getContextGraph`, `addContextStep` |
| Project refresh | [`refreshProject`](#review-a-source-refresh) with `preview`, `apply` or `rollback` |
| Documents | `listDocuments`, `openDocument`, `readDocument`, `editDocument`, `resetDocument`, `history` |
| Configurations | `listConfigurations`, `createConfiguration`, `switchConfiguration` |
| Sections of the open document | `listSections`, `readSection`, `editSection` (own body only), `insertSection` (`position`: `after` or `firstChild`), `moveSection` (`direction`: `up` or `down`), `removeSection` |
| Reasoning notes and review comments on the open prompt | `listAnnotations`, `readAnnotation`, `createAnnotation`, `updateAnnotation`, `deleteAnnotation` |
| Design of the open prompt | `getDesign`, `setDesign` (`input`, `workflow`, `output`), `verifySample` (`sample`, `contract`), `listWorkflowPatterns`, `applyWorkflowPattern` (`patternId`) |
| Verification of the open prompt | `listChecks`, `runChecks`, `getFindings`, `proposeCheck` (`kind`: `rule` or `criterion`), `getProposalStatus` (`proposalId`) |
| Evaluations of the open project prompt | `listSuites`, [`saveSuite`](#save-a-suite), `runSuite` (`suiteId`, `allowPaidRun: true`), `getEvaluationResults` (`evaluationId`), `compareVersions` (`suiteId`, `baselineTag`, optional `candidateTag`, `allowPaidRun: true`) |
| Live editor resources | `readEditorResource` (`resource`: `document`, `sections`, `findings`, `reviews` or `events`) |

Annotation commands use the open document's `rootId` and optional `variantSymbol`. Create with `quote`,
`reasoning` and optional `color`. Include the zero-based UTF-16 `start` for repeated text. Read, update
or delete by `annotationId`. Pass `review` as `open` or `resolved` to track feedback. Updates preserve omitted fields. Each response
includes the design `version`. Writes use project history and leave the Markdown unchanged.
See [reasoning notes](mcp.md#reasoning-notes) for attachment and review behavior.

Section and design commands take `rootId` (and `variantSymbol` for a variant) of the open document and a
`sectionId` from `listSections`; design commands without `sectionId` act on the whole prompt. `setDesign` and
`applyWorkflowPattern` run the Design panel's Save checks and save function, then open the Design panel on the
changed scope; a design the validator rejects fails with `invalid_input` and changes nothing. `proposeCheck` never
saves: the proposal waits in Verify → Checks & criteria until the person accepts, edits or rejects it. No command
starts the paid AI review. Each section edit is one text change through the editor's save path: an undo point and one
commit, and the graph and the outline update in the tab. The gateway rejects an unknown action
(`unsupported_command`) and invalid parameters (`invalid_input`: a missing field, a wrong type, a value outside an
`enum`) before it routes anything to a tab. `ps capabilities` prints each command's parameter schema.

The editor owns the live draft and recent actions. A tab sends `editor.changed` with the names of updated
resources, and the gateway adds the authenticated tab ID. Controllers opt in with `editorEvents: true` in `hello`.
The update contains resource names only. `readEditorResource` fetches content through the normal target check.

MCP keeps subscriptions on the persistent stdio connection and forwards updates for subscribed URIs. The
request-local HTTP transport serves resource discovery and reads. [MCP resource subscriptions](https://ts.sdk.modelcontextprotocol.io/v2/servers/resources)

A command's result can mean different things. Phase 1 supports one completion level:

- **`applied`** — the tab's handler finished and the change is in the editor's working state (for edits:
  committed to the tab's history). This is the default.
- `committed` and `rendered` are reserved. A command that asks for them with `waitFor` fails with
  `unsupported_completion`.

Messages for one command:

```
controller → gateway  { type: "command", requestId, commandId, action, params, target?, waitFor?, timeoutMs? }
gateway → controller  { type: "command.accepted", requestId, commandId, target: { browserId } }
gateway → tab         { type: "command", commandId, action, params }
tab → gateway         { type: "command.result", commandId, ok, data | error, code? }
gateway → controller  { type: "command.result", requestId, commandId, state: "completed" | "failed",
                        completionLevel: "applied", target, data | error }
```

`commandId` names the logical operation; a second command with a `commandId` that is still running fails with
`duplicate_command`. `requestId` names one transport attempt.

**Failures that may have taken effect.** If the tab does not answer in time (`timeout`) or disconnects before
answering (`disconnected`), the error carries `outcome: "unknown"`: the command may have run. Read the document
before you retry a change. Every other failure carries `outcome: "none"`.

**Revision scopes** (a document or project revision a command can be conditioned on) are Phase 2. Phase 1
commands are not conditional.

## Errors and exit codes

Error codes are stable and never renamed: `invalid_input`, `unsupported_version`, `unsupported_command`,
`unsupported_completion`, `unauthorized`, `forbidden`, `ambiguous_target`, `missing_target`, `not_ready`,
`duplicate_command`, `too_many_pending`, `payload_too_large`, `timeout`, `disconnected`, `command_failed`,
`internal`. A tab's own failure (for example "Open the document first") is `command_failed` with the tab's
message. A tab may report three more specific codes for its own failures: `invalid_input` (for example a section
tag with spaces), `missing_target` (an unknown section id) and `not_ready` (the document is still loading). The
tab sends the code in `command.result` (`code`); the gateway relays only these codes and reads any other code as
`command_failed`, so a tab cannot report a transport failure such as `timeout`.

The CLI's exit codes: `0` ok · `1` command failed · `2` usage or invalid input · `3` cannot connect (no
Studio, bad token, no common version) · `4` no tab, unknown tab or ambiguous tab · `5` timeout or disconnect
while a command ran.

## Limits

| Limit | Value | When exceeded |
|---|---|---|
| Frame size | 2 MiB + 4 KiB | The gateway closes the connection with `1009`. The client library refuses a larger command locally with `payload_too_large` and sends nothing. |
| Commands in flight per controller | 32 | `too_many_pending` |
| `hello` deadline | 5 s | Close `4408` |
| Command timeout | default 30 s, at most 300 s | `timeout`, outcome `unknown` |
| Liveness | ping every 30 s | A socket that misses a pong is closed. |

## Deprecated HTTP and SSE transport

The previous transport (`POST /__control/command`, `GET /__control/events`, `POST /__control/response`) stays
for one release and is then removed.

- The CLI and the MCP server use WebSocket by default. `ps --transport http` still uses the old route.
- When any tab is connected over WebSocket, `POST /__control/command` routes through the gateway with the same
  target rules (an ambiguous target answers HTTP 409 with `errorCode` and `candidates`; it accepts an optional
  `browserId`). Otherwise it uses the SSE relay.
- Its responses carry `Deprecation: true` and a `Link` to this page.
- An editor tab falls back to SSE only when the browser has no WebSocket or its first WebSocket connection
  fails (for example against an older server). After one successful connection it reconnects with backoff.

## Status of the specification items

"Verified end to end" means a test drives real processes or a real browser through the real entry points
(the CLI process, the MCP server, a Playwright tab). "Isolated tests" means real sockets against the real
gateway with a scripted tab, or unit tests. Requirement summaries are Prompt Studio's reading of the spec.

### Acceptance tests

| Item | Status | Where |
|---|---|---|
| AT-01 handshake, capabilities, incompatible version fails before execution | Isolated tests | `server/control-ws/gateway.test.ts` |
| AT-03 two tabs: untargeted → `ambiguous_target` with candidates; targeted → only that tab | Isolated tests; CLI process in the outcome test | `gateway.test.ts`, `remote-control.outcome.test.ts` |
| AT-04 no tab → `not_ready`; tab closes mid-command → `disconnected`, outcome `unknown` | Isolated tests | `gateway.test.ts` |
| AT-15 result from the wrong tab ignored; bad token → `4401`; foreign Origin → 403 | Isolated tests | `gateway.test.ts` |
| AT-19 real CLI: JSON output parses, ambiguous → exit 4, no Studio → exit 3, stderr apart from stdout | Verified end to end (CLI process, real gateway) | `server/control-ws/remote-control.outcome.test.ts` |
| AT-20 oversized frame rejected; pending limit | Isolated tests | `gateway.test.ts` |
| CLI drives a real tab over WebSocket (docs, read, open, edit shown in the tab) | Verified end to end (Playwright) | `tests/e2e/control-channel.spec.ts` |
| Other AT items (revision scopes, progress events, subscriptions, `committed`/`rendered` levels, resumable results) | Not yet implemented | Phase 2 and later |

### Requirements

| Area | Status |
|---|---|
| One WebSocket endpoint, roles `browser` and `controller` | Verified end to end |
| Authentication in the first message, timing-safe token, `hello` deadline, Origin check on upgrade | Isolated tests |
| Version negotiation before any command | Isolated tests |
| Capability discovery (`welcome` catalog, `ps capabilities`) | Verified end to end (CLI process) |
| Target listing with tab state, `state.update` | Verified end to end (Playwright and CLI) |
| Stable `browserId` across reload when the old socket is gone | Isolated tests (gateway rule; tab storage in unit tests) |
| Validation before routing; target selection rules | Isolated tests |
| `command.accepted` / `command.result`, `applied` completion level | Verified end to end |
| Result accepted only from the routed tab (RC-37) | Isolated tests |
| Timeout and disconnect with `outcome: unknown`; duplicate `commandId` refused | Isolated tests |
| Stable error codes and CLI exit codes; JSON on stdout, diagnostics on stderr | Verified end to end (CLI process) |
| Frame size limit, pending limit, liveness pings | Isolated tests (pings: not tested) |
| No tokens or params in logs | Isolated tests |
| Deprecated HTTP route through the gateway, `Deprecation` header | Isolated tests |
| Revision scopes and conditional commands | Not yet implemented (Phase 2) |
| `command.progress`, `state.event`, `subscribe`, `command.status` (query a result after reconnect) | Not yet implemented |
| `committed` and `rendered` completion levels | Not yet implemented |
| Gateway-executed commands (no tab needed) | Not yet implemented |
| Idempotent replay of a finished `commandId` | Not yet implemented (only in-flight duplicates are refused) |

## Import and extend a loading plan

**First visit.** Open a standalone Studio tab. Even the welcome screen can list, open and resume projects.
Only use a local checkout the user authorized. A client holding the control token can open local repositories
and read project content. Keep the token private. After a project switch, wait for the tab to be ready
in `bun run ps targets` before sending another command.

```sh
bun run ps call openLocalProject --params '{"path":"/absolute/path/to/checkout"}' --json
bun run ps call previewClaudeStartup --json
```

Check the returned launch folder and file list. To switch folders, preview again with
`--params '{"folder":"packages/api/"}'` using a value from `folders`. Pass the exact `importParams`
object from the chosen preview as the argument to `importClaudeStartup`. For example, with just one file
and the project ID and revision from your own preview, the call looks like this.

```sh
bun run ps call importClaudeStartup --params '{"projectId":"SOURCE_ID","revision":0,"folder":"","paths":["CLAUDE.md"]}' --json
```

**Next visit.** Resume the imported workspace by its saved ID. A new prompt starts as a standalone
document. To add it to the saved plan, use the graph’s current revision and an editable entry point.

```sh
bun run ps call listProjects --json
bun run ps call resumeProject --params '{"projectId":"IMPORTED_ID"}' --json
bun run ps call createPrompt --params '{"rootId":"review","title":"Review"}' --json
bun run ps call getContextGraph --json
bun run ps call addContextStep --params '{"projectId":"IMPORTED_ID","revision":2,"entryPoint":"claude","rootId":"review"}' --json
```

Omit `entryPoint` to start another sequence. These edits stay in Studio. The original checkout stays
unchanged. If the team has updated the checkout since your last visit, review the changes below.

## Review a source refresh

Open the local project in a ready Studio tab. The CLI uses the same [review workflow](user-guide.md#review-external-prompt-changes) as the editor.

```sh
bun run ps call refreshProject --params '{"action":"preview"}' --json
```

Read the returned `previous` and `incoming` commits, `revision`, `documents`, `dependencies` and `unmatched` paths. The report contains prompt text, including an open private draft. Keep it local. Finish that draft before applying. For a mapped source, pass `prefix` and the previous commit as `previous` on both preview and apply. Use the same options and the returned review token.

For a locally imported Claude Code project, omit `prefix` and `previous`. Each document’s `previous` contains its last reviewed source text, `committed` contains the version at Git HEAD and `incoming` contains the working file. Use `source` for the working file or `git` for the committed version. A `keep` decision skips a newly discovered file.

For a preview with one changed prompt, replace `REVIEW_TOKEN` below with the returned `token`. Supply exactly one decision per reported document, using its full `source` path. Choose `keep`, `source`, `manual` with a `text` field, or `remove` for a deleted file.

```sh
bun run ps call refreshProject --params '{"action":"apply","token":"REVIEW_TOKEN","decisions":[{"source":"prompts/hello.md","choice":"source"}]}' --json
```

A stale token fails without changing the project. To undo the latest refresh before further edits, reuse its token.

```sh
bun run ps call refreshProject --params '{"action":"rollback","token":"REVIEW_TOKEN"}' --json
```

## Save a suite

Open the prompt first. This example saves a local suite without a provider or a model call.

```sh
bun run ps call saveSuite --params '{"rootId":"hello","suiteId":"greeting","name":"Greetings","cases":[{"id":"one","name":"Friendly","inputs":{},"userMessage":"Hi","expected":"Hello","checks":{"contains":["Hello"]}}]}'
```

Use the same JSON with MCP `save_suite`. Send 1–20 cases with unique IDs. Checks support
`contains`, `notContains`, `equals` and `json`. Reusing a suite ID replaces its full case list and keeps earlier versions.
Studio retains local tool overrides for matching case IDs.
Pass the optional project `revision` from `listSuites` to reject a save after a project edit.
