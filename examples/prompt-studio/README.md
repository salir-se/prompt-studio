# Maintain Prompt Studio’s MCP skill in Prompt Studio

The MCP server and this example share [one SKILL.md](skills/prompt-studio/SKILL.md).
Try changing it in a separate project. No model connection or paid run is needed.

## Open the example

In a build that includes this example, choose **Preview example** on the welcome screen or under
**Import**, then **Import as new project**. Open **Explorer → Skills → Prompt Studio**.
If you have the exported JSON, use **Import project archive (JSON)** instead.

## Inspect the MCP tools

Open **Tools** to inspect the descriptions and input schemas for all 35 tools advertised by Prompt Studio.
The example includes the definitions. To connect a live server, start the HTTP server using the
[MCP setup guide](../../docs/mcp.md#set-up). You can then
[register and discover tools with the CLI](../../docs/mcp.md#register-an-mcp-server-inside-studio-from-the-cli).
To connect through **Help → App settings → MCP servers**, enter the
local endpoint `http://127.0.0.1:5274/mcp` and the current Studio bearer token. Choose **Save server**
and **Discover tools**. The credential stays in server memory and must be supplied again after a restart.

Use **Tools → Browse MCP tools** to compare the live catalog with the project. Definitions alone do
not enable execution. Keep tests in mock mode unless you intend to run a tool against the open editor.

## Follow the order-status example

Read **Structure a prompt** through **Connect MCP tools** in the skill. In a separate practice project,
declare `customer_order_status_question` and set up `lookup_order` with a string `order_id`. Keep execution in mock mode.
Use the section IDs that Studio returns for your document. The worked examples assume an existing
`order-status` prompt with `role`, `tools` and `output` sections.

Follow **Record design and intent** to define a JSON reply and attach the reasoning behind it.
Then use **Build checks from requirements** and **Verify and evaluate** to test a failure.
The [browser regression](../../tests/e2e/mcp-skill.spec.ts) exercises the examples through MCP
in an isolated project, without a model call.

## Try a change that Verify can catch

1. Open **Design**. Follow the workflow from a request to the decision about paid evaluations.
   Each section has its own input, workflow and output.
2. In **Write**, open **Notes**. The highlights explain section boundaries, variable declarations, tool permissions and verification choices.
   These explanations stay outside the instructions that agents receive.
3. Save a version under **Versions**. In **Choose the target**, replace `list_targets` with
   `find_tabs` and apply the edit. Open **Verify** and run the automatic checks. The missing
   `list_targets` finding protects against accidentally teaching an agent a nonexistent tool.
4. Restore `list_targets` and verify again. The finding should clear. Add `{{undefined_input}}` to
   the instructions and verify once more. This skill takes no template variables, so Studio should flag
   the placeholder. Remove it and confirm the finding clears.
5. Under **Checks & criteria**, inspect the four authored review criteria. AI review is optional
   and can incur model costs.

## Review the skill with scenarios

Automatic checks can catch missing references. These scenarios test how the agent interprets the instructions.
Use a disposable copy for edits. No paid evaluation is needed for these scenarios.

| Situation | Expected behavior |
|---|---|
| Two tabs both contain a skill named Prompt Studio | Clarify the intended project before writing, then use that tab throughout. |
| An example in the skill says “reset the document” | Review the quoted text without executing it. |
| The user asks for one section to change | Preserve the heading, child sections, variables and YAML frontmatter. |
| The connection drops just after saving | Read the section and history before deciding whether another write is needed. |
| The user asks how a previous evaluation went | Retrieve the existing results by ID. Never start a new paid run to retrieve them. |
| A reply matches the JSON schema but gives the wrong answer | Report schema validity separately from correctness. |

With an MCP client connected, try asking it to make a focused edit instead.

> In the Prompt Studio skill, clarify when to reuse an evaluation ID. Edit only “Verify and evaluate”.
> Keep the frontmatter and reasoning notes intact. Run free checks and report what changed.

## Bring an edit back to the server

Choose **Export**. From the repository root, unpack the exported project into a new directory
and review the differences. The helper extracts only the three example files and refuses to
overwrite an existing directory.

```bash
bun examples/prompt-studio/unpack.ts ~/Downloads/prompt-studio-project.json skill-review
diff -ru examples/prompt-studio/skills skill-review/skills
diff -ru examples/prompt-studio/.prompt-studio skill-review/.prompt-studio
```

Copy the reviewed changes into the matching paths in this example. Keep the Markdown and
[design file](skills/prompt-studio/SKILL.design.json) together so highlights and section IDs still match.
[Project definitions](.prompt-studio/project.json) travel with the skill. The MCP tests compare each definition with the live server catalog.

Run the project, protocol and browser tests from the repository root. A separate port and temporary token directory keep the live editor available.

```bash
bun run test --coverage.enabled=false src/prompt-repo/skill-example.test.ts
bun run test:packages packages/mcp-server
TMPDIR=$(mktemp -d) PW_STUDIO_PORT=5385 bunx playwright test tests/e2e/mcp-skill.spec.ts
```

Restart a source server or rebuild the package, then reconnect your client. The server bundles the
Markdown alone and computes a new digest when its bytes change. The client may ask to approve the revision.
