# Prompt Studio user guide

[Back to README](../README.md)

## Open a view by link

Use **Copy link** in the project toolbar or the mobile **File** menu. For an open dialog, copy the address bar.
Open the link on the same Studio server. Back and Forward revisit earlier views. You can follow file links
and return to a draft while editing. Finish or discard an unsaved edit before leaving its editor.
If the link targets another project, Studio asks before switching the shared server to it.

For a shortcut, replace the part of the address beginning with `#`. Shortcuts use the active project and the
document already open in this tab. Include `/doc/<id>` to target a specific document from a fresh tab.

| Destination | Short link |
| --- | --- |
| New prompt or add existing | `#/new`, `#/adopt` |
| Project, versions or sharing | `#/project`, `#/versions`, `#/share` |
| App, model or MCP settings | `#/settings`, `#/models`, `#/mcp` |
| Tools or variables | `#/tools`, `#/variables` |
| Write, graph or design | `#/write`, `#/graph`, `#/design` |
| Claude Code startup | `#/startup` |
| Context graph | `#/context`, `#/doc/order-status/context` |
| Notes, final prompt or history | `#/notes`, `#/final-prompt`, `#/history` |
| Findings, checks or AI review | `#/verify`, `#/checks`, `#/verify/ai` |
| Run, test suites or comparison | `#/run`, `#/tests`, `#/evaluate/compare` |
| Help or keyboard shortcuts | `#/help`, `#/shortcuts` |
| Inspect or edit the Output section | `#/doc/order-status/graph/output`, `#/doc/order-status/edit/output` |
| Check a specific document | `#/doc/order-status/verify/checks` |

Replace `order-status` and `output` with the document and section IDs from your project. Copied links include
the project ID and can include a selected note, saved test, run, tool or file. They open the current saved content.
Unsaved text, credentials, file uploads and destructive confirmations stay out of links. Opening a link never
submits a form, starts a paid run or grants access to the project.

## Project workflow

1. Launch `prompt-studio`. The project entry offers **Create project**, **Open project**, and recent projects. Create a project, then choose **New prompt**
   to create the first prompt. An empty project is valid; no placeholder prompt is required.
2. To continue existing work, enter a local Git repository path or an HTTPS Git repository URL in
   **Repository URL or filesystem path**, optionally select **Source branch**, then choose **Open project**.
   This can reopen a previously published branch. The editor makes an isolated in-memory copy. It never modifies
   the source checkout, its index, or its branch. Select a name under **Recent projects** to reopen it in one click.
   The welcome screen and **Your prompts → Project** show the five latest projects in this browser, most recent first.
   The current project counts toward the five. Find the rest under **Other saved projects**.
3. Create a prompt and write in **Write**; preview the draft and choose **Apply changes** (Ctrl/Cmd+S or Ctrl/Cmd+Enter).
   **Explorer** groups prompts and skills separately, searches both, and exposes a keyboard-operable section tree. Its actions add named sections,
   reorder, remove, edit, and design sub-prompts. Browsing preserves unapplied writing. On narrow screens,
   Explorer opens as a side drawer: search is focused; Close or Escape returns to your work.
   On desktop, drag the divider beside Explorer, Graph details or a workspace side panel.
   You can also Tab to the divider and use the Left and Right arrow keys. Studio remembers each
   width in this browser. Full-screen panels on phones have no divider.
   Mermaid previews in **Design** and rendered Markdown follow Studio’s light or dark theme.
   **Graph** and **Design** offer alternate views. **Variables** and **Tools** hold project-owned definitions;
   upload/download their JSON files there. Imports preview new names and conflicts before applying changes.
   The status bar counts placeholders without a declaration in project **Variables** or the open prompt's **Design**.
   Tool definitions describe availability; they do not grant runtime permissions. **Tools** flags project names that match
   discovered MCP tools or their normalized names, such as `documents_fetch` for `documents.fetch`.
   For several conflicts, choose **Follow MCP in bulk**. Studio selects tools that have one matching source.
   Clear any you want to keep local. For ambiguous matches, choose a source or leave the tool local.
   Confirm the selection once to save all links together. Existing links remain unchanged.
   To resolve a single conflict, choose **Follow MCP** on the project tool. Review the description and schema,
   then choose **Confirm switch** or select the matching server when several are available. This removes the
   local definition and keeps the name used in prompts. Rediscover tools to pick up server changes.
   If a link becomes unavailable, rediscover the original tool or use **Change MCP source** to choose a new match.
   **Browse MCP tools** opens a discovered schema for review. If the name is taken, Studio suggests a free name
   such as `list_targets_2`. Review or edit it before saving. The existing project tool stays unchanged.
   Choose **Use definition** to make a local copy. Edit its input schema in **Fields**, **Canvas** or **JSON**, infer
   it from an example of the arguments, or import a schema. Choose **Save tool** to keep the copy.
   The same editor is available for project tools and a new tool in **New prompt**.
   With **Follow MCP**, the server owns the schema. Expand **Input schema** in Tools or Graph to
   inspect it or choose **Export schema**. These actions never invoke the tool.
   In **Graph**, a small corner triangle marks toolbar buttons with more options. Hover over
   **Graph layout** below **Fit view** in the lower-left toolbar, or click, tap or press Enter.
   Choose **Columns** or **Radial** from the options that open to the right.
   Columns reads left to right. Radial places the document at the upper left and fans sections out
   clockwise in Markdown order. Files, variables and tools share the outer arc. Use **Fit view** to
   bring the root back into the corner after panning. Studio remembers zoom and manual positions
   separately for each layout in this tab. **Auto arrange** in the same menu resets manual positions in the current layout.

   Select **×** (Back to graph) in the upper-right corner of node details, source previews
   and file editors to return to the selected node. Studio asks before discarding unsaved file edits.
   Selecting a node or closing its details keeps your zoom level. If the details panel
   narrows the graph and would hide the node, Studio shifts it into view.

   **Collapse all sections** groups two or more referenced tools into one node with a count.
   It also groups file links when the same sections reference them in the same way and their file statuses match.
   For example, two links to headings in the same file appear as **1 file · 2 links**.
   Hover over a group to see its paths. Click it or press Enter or Space to reveal just that group.
   **Expand all sections** restores every section, file and tool. Collapsing one section leaves file links alone.

   Click a tool or focus it and press Enter. The right panel shows its project definition, matching MCP servers, input schemas and the sections that reference it. Inspecting a tool makes no tool calls.
   In **App settings → MCP servers**, register an HTTP(S) endpoint and discover its tools. **Run → Tool responses**
   chooses predefined JSON mocks or explicit real calls; test cases can override those choices. Calls and their modes
   appear in captured run/evaluation details. Bearer tokens stay in server memory.
   In **Design**, choose **Structured JSON** for the expected input or output of a prompt or section.
   In **Fields**, select **Root** or a nested object and choose **Add field**. Edit its name, type and rules.
   For an array, select **Items** to define each element. **Required** means the key must appear.
   **Allow null** lets its value be `null`. These settings are independent.

   Open **Canvas** to see how the fields fit together. Select a row to edit a field or a card header
   to edit the whole object or array. Select **Items** to define array elements. A star marks a
   required field. Solid lines connect nested cards. Dashed lines connect local references, including
   recursive ones. Select a linked row and choose **Follow reference** to see the target.
   Use **JSON** for shared definitions and composition rules. Studio leaves external references unresolved.

   Choose **Expand canvas** for more room. Drag the background to pan or a card header to rearrange it.
   **Auto arrange** resets moved cards. Focus the canvas and use the arrow keys to pan, **+** and **−**
   to zoom, or **Home** to fit the diagram. **Return to draft** or **Escape** keeps field edits in the
   draft. Use the usual save action to keep them in the project. Card positions and zoom are temporary.
   Large schemas may show a partial diagram. The complete schema remains available in **JSON**.

   ![Editing urgency in a nested routing object on the expanded canvas](images/schema-canvas.png)

   To start with real data, choose **Infer from sample**. Paste JSON, choose a file, or reuse
   **Use contract examples** or **Use test sample** for the selected contract. An array is one payload
   unless you select **Treat array as separate samples**. For example, try
   `[{"tracking":"T42","carrier":"Post"},{"tracking":null}]` as separate samples. Both records have
   `tracking`, so it is required and allows a string or `null`. Only one has `carrier`, so it is optional.
   Review the result for rules the data cannot show, such as a minimum length or an allowed list.

   Choose **Import schema** for a standalone JSON Schema object. Both import and inference accept
   up to 2 MB of JSON. Choose **Preview schema** to check existing examples, then **Apply schema**
   to replace just that schema in the draft. **Cancel** leaves the draft unchanged.
   Inference runs locally. Sample values stay out of the contract unless you select **Replace contract
   examples** before applying (up to 100 samples). Tool definitions keep only the inferred schema.
   **Export schema** downloads the current schema as a JSON file. Use the separate project Tools
   upload and download actions to transfer an entire tool collection.

   Expand a **Contract examples** row to see the full value. Changing a rule rechecks the examples for
   that contract. For example, in **Order status**, turn off **Allow null** on the output field `order_id`.
   The second example fails because the customer supplied no ID. Turn it back on to restore all three passes.
   Use **Test structured JSON** to check a new sample. **Use verified sample as example** replaces the
   contract's example list with that sample.

   Switch to **JSON** to edit the same schema directly, including references and composition rules.
   Switching views alone leaves the schema unchanged. **Save prompt design** checks the full design,
   including its examples, before saving. Save changes in Design, Variables and Tools before leaving the editor.
   Invalid schema JSON stays visible with an error and cannot be saved as the previous schema.
4. Applied edits use one project save path. **Saving changes…** becomes **Saved on this computer** after the recovery
   snapshot is written. **Versions → Save version** records a Git commit; version history can restore an earlier document
   through a new commit. Failed saves keep the pending work available for retry instead of claiming success.
   Saved versions belongs to the selected project and revision. Final prompt shows sample values in its preview while
   the editor and saved Markdown retain the original placeholders.
5. **Export project** downloads the current project files as JSON. **Import project** previews that archive and
   creates a separate project, preserving the currently open project. Prompt text, design data, variables, tools,
   unrelated files, and executable-file modes travel together; Git history and authentication do not.
   Export first saves pending edits and checks the selected project and revision. If another tab changes the
   active project or saved revision, export stops instead of downloading that tab's project.
6. When ready to share, choose **Share**, connect GitHub, supply a **New branch** and **Pull request title**, and choose
   **Publish branch and open PR**. A project created locally first needs an existing GitHub repository URL.
   Review the returned PR link. Publishing is explicit; editing and saving never send work to GitHub by themselves.

## Preview Claude Code startup

On first launch, enter a local Git repository path under **Bring a project** and choose
**Preview Claude Code import**. In an open project, choose **Claude Code startup** in Explorer.
For a local checkout, check **Project root** in the project bar or startup preview.
**Launch folder** selects a directory inside that checkout. After import, **Source folder**
identifies the checkout that supplied the copies.

Studio lists the startup documents automatically, even in a repository with no `prompts/` folder. Choose a file to
preview it. Previewing keeps the files read-only and leaves your saved Context graph unchanged.

To add one instruction to the **current project**, choose **Add existing → Claude Code loading sequence**.
Choose a **Launch folder** and **Instruction file**, then **Use selected file**. Review the text and
dependencies, describe the input and output, and choose **Save and verify**. Studio adds an editable
copy and records the source path. The original checkout and the saved loading sequence stay unchanged.
For a local Claude Code import the picker reads tracked files from the original checkout.

Choose **Import as project** to create and open a separate local project for the selected
launch folder. Studio copies the listed Markdown into editable prompts and skills, records
their original paths under **Files on disk** and opens the saved **Context graph**. Select
a step or branch to edit its copy in Write. Studio commits these copies to a new in-memory Git repository
and saves it locally. The numbered steps preserve startup order.
Skills, agents and conditional instructions appear as branches with their triggers. If only
on-demand files are available, Studio opens the first document without inventing a startup step.

Edits stay in the new project. On this computer, imports from the current local Git checkout
can [review later changes from Git and disk](#review-external-prompt-changes). Your original project remains
available under recent projects. Local-only files, `CLAUDE.local.md`, host settings and
unrelated repository files are excluded. Relative references in the Markdown keep their
original spelling. Studio does not rewrite them to point to the imported copies.
For example, importing `CLAUDE.md` creates `prompts/claude.md`. Studio includes eligible
`@path` imports automatically. An ordinary link such as `[Guide](docs/development.md)`
stays available for preview without copying the guide.

If Studio blocks an import with **HTTP 403** because the browser address is not allowed,
open the address printed by the Studio server. If you use port forwarding, the server
operator can add the exact trusted browser origin (scheme, host and port) to the
comma-separated `STUDIO_ALLOWED_ORIGINS` list, keep existing trusted addresses and
restart Studio. Reload the tab and retry. **Copy error details** includes the browser
address and steps to reproduce the failure. Review the address before sharing.
If clipboard access fails, select and copy the report manually.

<details>
<summary>Example of a blocked startup import</summary>

![Studio identifies the checkout and explains how to retry the import](images/startup-light.png)

[Dark theme](images/startup-dark.png) · [375 px screen](images/startup-375px.png)

</details>

On later visits, reopen the saved project under **Recent projects**. Choose **New prompt**
to create a standalone prompt. To include it in a sequence, open **Context graph**, choose
the prompt under **Add step** and select **Save sequence**.

**Launch folder** defaults to the project root. Try selecting `packages/api/`. Instructions
from its project ancestors apply before the package instructions. A deeper directory’s
instructions wait for access to that directory.

- **At session start** shows expected instructions in logical order. Studio checks `CLAUDE.md`,
  `.claude/CLAUDE.md`, `CLAUDE.local.md` and rules without path restrictions. It uses
  `AGENTS.md` and `.claude/AGENTS.md` as a fallback when no Claude instructions apply on the
  path to the launch folder. Relative Markdown imports follow their source up to four levels.
- **Discovered at startup** distinguishes available skill and agent descriptions from full
  instructions that load on invocation or delegation.
- **On demand** includes path-scoped rules, nested instructions and explicit-only skills.
  Studio shows known configuration filenames without executing hooks or commands.

The preview uses the project copy. When you open a local checkout directly on loopback,
Studio also checks untracked instruction names and rule files along the selected path.
Files marked **Local only** stay outside the project archive and saved plan. A Markdown
import cannot grant access to arbitrary untracked files. Studio skips symbolic links,
absolute imports, files outside the project, and private Studio metadata.

This is a prediction based on [Claude Code defaults](https://code.claude.com/docs/en/memory).
Managed or personal instructions, memory, plugins, active settings and hooks can change
a real session. Check `/context all` inside Claude Code to confirm loaded files.
Choose **Design loading sequence** or **Open saved plan** to work on a manual plan separately.

## Trace how a project loads documents

Open **Explorer → Design loading sequence** (or **Context graph** for an existing plan).
Choose a prompt, skill or Markdown file as the first step. Use **Add step** to connect another
file, then the up and down arrows to change the order. The × removes a step and leaves its
file intact. **Add entry point** starts a separate sequence. Each file can appear once in the editor.

With several sequences, **Overview** shows them all. Choose one from the sequence list to
**Focus** on its steps and relationships. File effect counts and filters follow the visible
sequence. Switch back to **Overview** to compare paths. Changing views keeps your edits.

Use an **entry point** for an independent start, such as opening a new session. Use a **step**
for the next file in order. A **branch** links a step to another path. For example, a skill
can load when someone invokes it, or a request for review can start a delegated session.
The source step shows the link. If the branch continues as a separate sequence, look above
its first step for the source and trigger. A sequence can have more than one incoming link.
Studio displays these triggers without running them.

**Save sequence** saves the plan in the project's working copy. Opening and closing the dialog
keeps your document draft and Graph selection. Click a prompt or skill to open it.
Use browser **Back** to return from a document to the graph and **Forward** to revisit the document.
Copy the address bar to share the graph. Focus in a link refers to the sequence number in the current saved plan.
The graph describes the author's plan. It does not record runs, load files or change model input.

Choose **Suggest from Claude Code files** to draft a sequence from Markdown files in the
current project. The helper uses root Claude instructions or falls back to AGENTS files.
It reads rule frontmatter to separate startup rules from rules that apply to matching files.
It suggests branches for nested Claude instructions, skills, commands, output styles and subagents.
If the project has only on-demand files, choose a first step before adding suggestions.

Review the order and triggers. **Undo suggestions** restores the previous draft before further edits.
You can also remove individual suggested branches. Only **Save sequence** writes the plan.
The helper assumes project-root defaults. It skips imports, personal and managed settings, hooks,
plugins and MCP configuration. Actual behavior depends on your
[Claude Code instructions](https://code.claude.com/docs/en/memory) and
[enabled features](https://code.claude.com/docs/en/features-overview).

To share a plan, commit the `contextGraph` in `.prompt-studio/project.json` with the project.
Edit custom triggers, branching order and session rules in that file. The dialog displays these
relationships and protects custom ordering from accidental edits.

```json
{
  "entryPoints": ["system", "wake"],
  "edges": [
    { "from": "system", "to": "wake", "kind": "ordered", "trigger": "After startup" },
    { "from": "wake", "to": "discover", "kind": "conditional", "trigger": "Research requested", "path": "skills/discover/SKILL.md" },
    { "from": "wake", "to": "reviewer", "kind": "delegated", "trigger": "Review requested", "source": "Request router" },
    { "from": "reviewer", "to": "wake", "kind": "wake", "trigger": "Review complete" }
  ]
}
```

Use document IDs for prompts and skills. For other Markdown files, use `file:` and the project-relative
path, such as `file:docs/policy.md`. Only `ordered` edges enforce precedence.
Use `peer` for related documents without an order and `host-only` for host processing outside the model.
Delegation defaults to a fresh session. Other model edges default to the same session.
Set `session` to `same` or `fresh` to override. The optional `source` names the origin of the relationship.
The optional `path` records the expected target file. Explorer warns about stale paths, missing documents
and cycles of ordered edges. A return via `wake` can form a loop.

### Record how a file affects context

In the context graph choose **Add step → File effect…**, or start a sequence with **Add first step → File effect…**.
Select an indexed file or declared source, or enter a project-relative path for a generated file.
Choose a profile and trigger. You can add the same path several times and reorder its effects.
Select a card to edit it, then **Save sequence** to keep the plan.

| Effect | What the step represents |
|---|---|
| Configuration, discovery or execution | Host work. It contributes no model text. |
| Metadata in context | A description or other selected metadata reaches the target context. |
| Full text in context | The file body reaches the parent or the named delegated agent. |
| Returned output | Only the named result field reaches the selected context. Enter the field name and omit its value. |

For a hook, add **Execution** at SessionStart and **Returned output** for the selected field.
For a skill, separate startup discovery, the description in the parent and the full body on invocation.
Choose **Delegated agent** for a preload in another context. Mark a memory index **Disabled** when
a profile skips it. The filters count explicit effects separately from the documents in Explorer.
Disabled steps contribute no model text.

**Declared only** means the plan names a file. **In local copy** means Studio indexed it.
**Verified in checkout** means Studio verified a declared source path on this computer.
Enter an **Observed run ID** only when you have separate evidence. Studio displays your reference
without collecting a trace. File effects never execute code, read file contents or change model
input. Labels and relative paths are saved in `contextGraph.effects` and may be shared through Git.
Keep credentials, configuration contents and raw results out of those fields.

## Code highlighting in Markdown

Add a language name after the opening triple backticks in your Markdown, then choose
**Preview draft** or **Rendered**. Try this example in a draft.

````markdown
```csv
id,name,status
1,"Lee, Amy",ready
2,"Patel, Dev",pending
```
````

Use **#** to show line numbers and **Wrap** to fit long lines to the panel. Blocks over
14 lines have an **Expand** button. **Copy** puts just the code on the clipboard, preserving
indentation and line breaks. These controls leave your draft unchanged.

| Content | Fence labels |
| --- | --- |
| Data and configuration | `json`, `yaml` (`yml`), `toml`, `csv`, `env` (`.env`, `dotenv`), `ini` |
| Shell and containers | `bash` (`sh`, `shell`), `dockerfile` |
| Programming | `javascript` (`js`), `typescript` (`ts`), `jsx`, `tsx`, `python` (`py`) |
| Markup and styles | `markdown` (`md`), `html`, `xml`, `css` |
| Requests and queries | `http`, `graphql` (`gql`), `sql` |
| Changes | `diff` (`patch`) |

CSV colors repeat by column. Quoted commas, doubled quotes and line breaks stay inside their
field. Diffs show additions in green and deletions in pink, retaining the `+` and `-` markers.
HTML and XML examples display as text. Unlabeled blocks and unknown languages stay plain.

Compare the same examples in [light mode](images/markdown-code-light.png),
[dark mode](images/markdown-code-dark.png) and [a narrow preview](images/markdown-code-375px.png).

## Formatting on Apply

Studio cleans up heading spacing, trailing spaces and repeated blank lines when you apply Markdown edits.
Write applies formatting to the document. Editing a section in Graph, the CLI or MCP limits formatting to that body.
Undo restores the previous text and highlights together. Typing, opening a project and editing only a note leave the source alone.

Label fenced examples with `json`, `jsonc`, `yaml`, `yml`, `js`, `javascript`, `ts` or `typescript`.
Studio uses two spaces per indentation level and expands compact JSON objects and arrays, including standalone JSON lines.
Keep literal one-line examples in inline code or a `text` fence. Skill front matter and unsupported fenced languages stay intact.
If a code example fails validation, Studio keeps its source and shows a warning. Formatting also stops if a highlight
cannot be moved safely. Use **Verify** on the saved prompt to check the instructions and examples.

## Review external prompt changes

### Imported Claude Code project

In standalone Studio, open your saved import and choose **Your prompts → Project → Refresh from Git and disk → Preview changes**. This option is available when you imported the current working tree of a regular local Git checkout, without a branch override.

- Compare the text at import or the last review with your Studio copy and the file on disk. If Git and disk differ, you can also inspect the committed version at HEAD.
- Choose **Use file on disk**, **Use Git version** when it differs, **Keep Studio version**, or **Edit merged text** for each change. Newly discovered tracked instructions can be added as standalone documents. Use **Add step** to place one in your saved sequence.
- Choose **Apply reviewed changes**. Studio checks the sources again before saving. To undo the review and restore its previous baseline, use **Refresh history → Roll back last refresh** before making another edit.

The local link and review baseline stay on this computer. Studio checks previously imported paths and discovers eligible Markdown from the current Git commit. It includes uncommitted edits to these files. New untracked files and private instructions stay outside this review. The original checkout, standalone Studio prompts and the order you designed stay unchanged.

### Other local Git projects

Open a local Git checkout in standalone Studio. Commit upstream changes before comparing. Studio reads committed Markdown and keeps the checkout untouched.

1. Choose **Your prompts → Project → Refresh from Git**. The project checkout uses the commit at import or the last completed refresh as its starting point. You can enter a different full commit ID.
2. For a sibling checkout, [map a source folder](#files-and-recovery) first. Select its prefix and supply the previous 40-character Git commit ID on the first refresh. Each reviewed document needs one declared Markdown source under that prefix. Use regular Git checkouts without symbolic links.
3. Choose **Preview changes**. Compare the previous text, incoming changes at the checkout’s current commit, and your Studio draft. A conflict means both sides changed differently. Finish any private editor draft and preview again before applying.
4. Review the block changes, SHA-256 digests and dependencies. A file with the same name elsewhere cannot inherit the original document’s notes. Paths outside the project layout or selected mapping appear separately when they share a filename. Update the mapping separately if needed.
5. For each document, keep the Studio version, use the source text, enter a manual merge or confirm removal. Choose **Apply reviewed changes**. If the project, committed source, mapping or evaluation data changed, preview again.

Notes follow an unchanged paragraph only when its full text and section match uniquely across the three versions. Rewritten or ambiguous paragraphs leave their notes detached for review. Review tools, graph links, criteria, suites and prior evaluations before relying on them. Studio keeps the local design and records metadata differences for review. It does not import external tool definitions, run evaluations or modify the source checkout.

Open **Refresh history** to see past decisions. **Roll back last refresh** restores the affected files and their designs until another project revision is saved. After later edits, use individual automatic checkpoints under **Versions**. For repeatable reviews, see [the CLI workflow](remote-control.md#review-a-source-refresh).

## Follow an agent across refreshes

Keep the same tab open as the agent edits. After a reload, Studio opens the current server version of the
document and restores Write or Graph, the text selection and scroll position, the graph layout and inspector,
and the active review panel. Verify restores the selected scope and tab, recalculates automatic checks
and keeps proposals available for a decision. A refresh never requests another paid review or evaluation.

If the saved prompt changed while you had an unapplied writing draft, Studio keeps your draft visible
and blocks Apply. Copy your work before discarding the draft to see the new version. Review and merge your
changes there. The Graph section editor and unfinished comment and note dialogs also
support recovery. Finish editing other forms and settings before reloading.

Studio stores workspace navigation, writing drafts and reasoning notes locally in IndexedDB by browser
tab, project and branch. Session entries can expire after 30 days without updates. Clearing browser data
removes this recovery information and recent visit order. Applied project files remain on the Studio server.

## Ask for a change

In **Write** or the Graph section editor, select a passage and right-click to choose **Add comment**.
The menu also offers Cut, Copy, Paste, Select all and **Annotate**. For example, highlight
“Reply with JSON.” and ask “Which fields are required? Show a valid example.” Choose **Save comment**,
then **Apply changes** in Write or **Apply** in the section editor to share it with connected agents.

**Notes** and Graph section cards show unresolved counts. When an agent edits the highlighted text,
Studio marks the comment resolved and records the before and after text in a **Changes report**.
Hover over the highlight or open **Notes** to review the thread. Check detached comments in Notes.
Use **Attach to selection** to anchor a detached comment to a replacement passage.

![An agent’s changes report in the Notes panel](images/review-light.png)

[Dark theme](images/review-dark.png) · [Mobile view](images/review-mobile.png)

When satisfied, choose **Close** and apply your changes. This removes the highlight and thread.
Use **Versions → Saved versions → Automatic checkpoints** to recover a prior local revision.
Restoring a checkpoint restores the prompt and design together, including the comments saved at that time.

Comments stay out of the prompt text and automatic AI review criteria. Use **Annotate** to record
a lasting design decision instead.

[CLI reminders](cli.md#review-comments) and [MCP notifications](mcp.md#review-comments) let an
agent find applied feedback across the active project.

## Explain a passage with a reasoning note

In **Write → Markdown**, select a passage and choose **Annotate** or press **Alt+M**.
Write why the instruction matters, choose a color and select **Add note**.
Use **Apply changes** to save the notes and text together. **Discard draft** resets both.

Hover over a highlight for a preview. Open **Notes** to read the full reasoning, jump to a passage,
edit its note or delete it. If the highlighted text changes, **Verify** flags the detached note.
Select the replacement text and choose **Attach to selection** in **Notes**.

In **Graph**, select a section to preview its saved notes and review comments in reading order.
Each note appears in the deepest section containing its entire highlight. Choose **Edit section → Notes**
to read long notes and replies or make changes. The badge on the graph counts only open comments.

Notes travel with the project's design JSON, including exports and shared versions. They stay out of
the prompt Markdown, final prompt and normal runs. When you request a whole-prompt AI review, the
configured reviewer receives attached reasoning notes as criteria. Detached notes stay out of the review.

## Run and compare prompts

Open a project prompt, then choose **Run** (Alt+4). In **Settings**, choose a provider/model, enter its API key,
and configure the absolute local folder containing your skills. Studio searches that folder for `SKILL.md` files.
After saving, the API key field shows a masked preview. **Show key** and **Hide key** work for a key you
enter on this page. After a reload, only the preview is available. Leave the field blank to keep the key
for the same provider and endpoint. Keys stay in memory and must be re-entered after a server restart.

Choose **Test connection** to try the selected provider, model and endpoint before or after saving.
Studio sends a short model request that may incur provider charges. The test does not save settings or
send your project content. A successful response shows the latency.

Attach skills in any run mode. In **Single run**, supply variable values
and choose **Run prompt** (Ctrl/Cmd+Enter). The captured output, prompt and reference snapshots stay in local history.
Opening Run preserves an unapplied writing draft; the request captures its current text.

Open **Evaluations** (Alt+5) for a bottom panel where **Test suites** saves input cases and output checks. Expand or minimize it without losing drafts; desktop writing stays available above it. In **Compare**, choose two Git tags or a tag and
the current draft. **Save a Git version tag** commits saved project content and creates a tag without overwriting
an existing one. Apply writing and wait for project saving before tagging. Tags remain in Studio's isolated Git copy;
creating one does not push to the source repository. Existing local/remote repository tags are offered automatically.

Run a comparison with the same suite, model, skills and current file context for both prompt versions. Optionally
supply a judge model and rubric. Per-case outputs, deterministic check results and advisory judge verdicts remain
separate and reviewable. Download an evaluation as JSON when needed. Saved suites stay local by default. Results and run history stay on this computer. Skills and project files supply text context; scripts and Mermaid workflows are not executed. MCP tools run only through explicitly selected real/mock bindings.

### Share selected suites through Git

1. Save a suite in **Evaluations → Test suites**. Open **Share suites through Git** and choose **Preview export**.
2. Check the JSON for sensitive information, including free text. Studio blocks redacted and server-only inputs.
   The file omits tool overrides, provider settings, responses and run history.
3. Choose **Add to project**. For an existing file, review the project copy before choosing **Replace project copy**.
   Repeat for each suite you want to share.
4. Save a Git version in **Project**. The reviewed files travel with the project in exports and pull requests.
5. In another copy, open the same prompt and choose **Preview import**. Review a suite, then choose **Import suite**.
   Studio keeps the IDs and refuses to overwrite an existing local suite. No model or provider is required.

The `prompt-studio-suite@1` file contains a single suite. For `prompts/hello.md` it lives under
`.prompt-studio/suites/prompts/hello/`. The filename is the SHA-256 digest of the JSON-encoded suite ID plus `.json`.
A later local edit stays private until you export again. Review tool settings before running imported cases.

## Add a verification harness

Graph sections show automatic/AI counts before running checks, with basic/authored and Design-derived/authored
breakdowns. Click a count or activate it with the keyboard to open that section. Not checked, Current and Stale
are independent for automatic and AI review; counts never imply a passing result.
After a check, expanded sections label their finding count, such as `1 finding` or `2 findings`.

In **Checks & criteria**, choose a source-aware preset or edit an automatic check to save and recheck directly.
AI criteria remain editable before an explicit save. Harness setup preserves the prompt; View source and Save and
recheck perform an intentional repair. Optional project AI review uses the shared Run connection and authoritative
saved profiles, capturing source/profile hashes. Closing the panel preserves review evidence in the open editor.
**Whole-prompt evaluation tests** opens the bottom panel; cases are not counted as section tests without a mapping.

### Check individual paragraphs

1. In **Write**, highlight a passage inside one paragraph and choose **Annotate**. Apply the note.
2. In **Verify → Checks & criteria**, save a behavioral criterion for the section or whole prompt.
   Add a **Required text** check if specific wording matters.
3. Open **Coverage & requirements → Paragraph coverage**. Expand the passage, choose its criterion,
   select any required text checks and choose **Save link**. **Show in source** selects that block.

Each list item, fenced example and table appears as a separate block. Studio skips frontmatter,
headings and dividers. Nested passages belong to their deepest section. A block is **covered**
when at least one reasoning note links to a saved criterion and the linked required text is present
in that block. AI review results are separate.

Filter for **Uncovered** instructions, **Changed** passages or **Detached** notes.
Review changed links and save them again to accept the current text. Reattach a detached note
in **Write → Notes**, or remove an obsolete link. Detached notes appear for the whole document
because they no longer identify a single passage.

The design sidecar stores the original block text and IDs for change detection. Review it before sharing.
Links stay out of the model input. Read the applied report with `ps checks <rootId> --blocks --json`
or pass `blockCoverage: true` to the MCP tool `list_checks`.

## Connect GitHub

Choose **Connect GitHub**, open the displayed GitHub authorization link, and enter its one-time code. Return to
Prompt Studio while it checks authorization. The distributed app supplies a public GitHub client ID; advanced
installations can override it with `STUDIO_GITHUB_CLIENT_ID` or the connection panel's client ID field.

For an independently registered GitHub App, enable **Device flow**, grant repository **Contents: Read and write**
and **Pull requests: Read and write**, and install the app on the selected repositories. Use its **Client ID**,
not the numeric App ID. Device authorization does not use a callback URL or client secret. Access is limited by
both the user's permissions and the app's installation. See GitHub's
[device authorization documentation](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app#using-the-device-flow-to-generate-a-user-access-token)
and [GitHub App permissions](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app).

Editor authorization stays in server memory. Reconnect after restarting the program or when authorization
expires. It is never included in project files, browser storage, recovery snapshots, or exports.

## Files and recovery

Graph checks the Studio project first. For a local Claude Code import, it also checks the original
Git checkout. It uses the original document location for relative links, even when Studio moved the
document during import.

- **Found** opens the editable project file.
- **Source** opens a read-only preview from the checkout. For a link such as
  `docs/development.md#repository-layout`, Studio opens `docs/development.md` and highlights the
  heading when it finds a match. Hover over the highlight or focus it with Tab to see the line
  number, link target and referring document and section. Escape dismisses the tooltip.
  Select **×** to leave the project unchanged.
- **Import into project** copies the previewed file to the same relative path in Studio.
  You can edit the copy immediately. The checkout stays unchanged. All links to that path now use the copy.
  If the original changes before import, reopen the preview to review the latest contents.
- **Ambiguous** lets you choose between matching paths. **Source unavailable** lets you retry the lookup.
- **Missing** means Studio found no eligible match. Check the path and whether Git tracks the file.

Referenced Markdown files open in **Raw**. Choose **Rendered** beside the filename to read the
formatted document. Both views highlight the linked heading in source previews. For a project copy,
Rendered shows your current draft. Switch back to Raw to continue editing. Switching views never
imports or saves a file. The preview shows image descriptions and opens web links in a new tab.

Select a local link in rendered Markdown to read the file in place. Studio shows the project copy
if one exists and highlights the linked heading when available. Follow another link from there,
or use the browser’s **Back** and **Forward** buttons. **Back** in the reader or Escape returns
one file at a time, keeping your editor draft and scroll position.

Choose **Copy link to file** in the reader header to reopen the file and linked heading on the same
Studio server. The URL includes relative file paths and heading fragments. It omits draft text.
Opening the link leaves the files unchanged. Studio checks the links from the saved prompt through
up to eight intermediate Markdown files before offering **Import into project** for eligible checkout files.

If a file fails to open, follow the advice in the panel. For **HTTP 502**, check that Studio
is running and reconnect any port forwarding tunnel. **Retry** repeats only the read.
If the problem continues, choose **Copy error details** to share the time, browser address,
request type, endpoint and status with a developer. The report excludes file names, paths,
contents, project IDs and the server response. If clipboard access is blocked, select the
report in the text box and copy it manually.

Source previews require a direct local connection. Studio checks links in the saved document and reads
the current checkout contents of files tracked at HEAD. Supported text files must be at most 1 MiB.
Studio skips symbolic links, private configuration, untracked files and paths outside the checkout.

In Claude Code projects, Studio treats `[Vocabulary](@docs/ps-vocabulary.md)` like
`@docs/ps-vocabulary.md`. Graph marks the link **Load before prompt**. Studio resolves it
relative to the original file, follows up to four levels of imports and skips code examples.
Markdown included in the startup sequence opens as an editable prompt. Other eligible
dependencies keep their original paths in the project.

When you apply edits or reopen a linked local project, Studio copies missing eligible
`@` dependencies into the project draft. **Save** records the copies in project history.
Studio preserves existing copies and leaves the original checkout and link text unchanged.
Removing an `@` link leaves its project copy in place.

Explorer shows the filename below each document title. Search by title, filename, or path.
In **Write → Markdown**, open **…** beside Notes for **Files on disk**, **Workflow steps**
(Alt+W), and **Line numbers**. In Graph and Design, **…** beside the title opens the file paths directly.
Copy a project-relative path with forward slashes or Windows separators. When Studio runs
locally with a local checkout, **Local checkout** lists the original files that exist on disk.
Studio saves edits in a separate working copy.

For a document assembled from other files, add an optional `documentSources` entry to
`.prompt-studio/project.json` keyed by document ID, for example
`"documentSources": { "router": ["templates/base.md", "scripts/build.py"] }`.
Use project-relative paths with forward slashes. These paths are searchable references.
Studio does not run the scripts or insert their contents into the prompt.

For sources in another Git checkout, use a logical prefix such as `runtime/policies/base.md`.
Open **Files on disk → Local checkout → Source folders**. Enter the absolute path to the
checkout for `runtime/` and select **Map folder**. Studio looks for `policies/base.md` there.
You can update or remove the mapping in the same menu.

Mappings apply to source references across this saved project on this computer. They take
precedence over matching paths in the review project. Prompt and design paths stay in the
review checkout. **Not mapped** means the reference has no local match or mapping.
**Unavailable** means Studio could not verify the file. Check for a missing checkout, missing
file or symbolic link. Only verified paths have a copy button.

The mapping controls require a direct local connection to Studio and a local project checkout.
Studio stores the folders with local recovery data and excludes them from Git, exports and model input.

Prompt documents use `prompts/<id>.md`; skills use `skills/<name>/SKILL.md`. Markdown is the clean prompt, ready to copy into an agent.
Designs and configuration live beside it in `prompts/<id>.design.json` or
`skills/<name>/SKILL.design.json`. Opening an older project moves its embedded metadata into these separate
files in Studio's isolated copy; the source checkout is not changed. Shared definitions live in `.prompt-studio/project.json` with format
`prompt-studio-project@1`, project name, serializable authored variable definitions, and tools.
Each local tool stores `name`, `description` and `inputSchema`. A linked tool stores `name`, `mcp.serverId` and
`mcp.toolName`. The ID refers to a server registered in Studio. On another machine you may need to relink it.
Secret and server-only variables cannot include sample values.

### Set Explorer order in Git

Add an optional `documentGroups` array to `.prompt-studio/project.json`. Keep your existing name, variables and tools.
For example, this project puts a skill between two prompts.

```json
{
  "format": "prompt-studio-project@1",
  "name": "Assistant",
  "variables": [],
  "tools": [],
  "documentGroups": [
    { "label": "Startup", "description": "Load these first", "documentIds": ["system", "discover"] },
    { "label": "Response", "documentIds": ["answer"] }
  ]
}
```

Use the filename stem for a prompt and the folder name for a skill. Give each group a unique label and list each ID once.
Commit the file and reopen the project. Explorer, CLI `listDocuments` and MCP `list_documents` follow the same order.
Search hides empty groups. Missing IDs are skipped. Unlisted documents remain available below the groups.
These labels and descriptions stay outside the prompt text. Omit the array to keep the default layout.

### Local recovery

The server keeps repository contents and Git objects in memory. Its atomic local recovery file is
`~/Salir Prompt Studio/repositories/projects.json`; the installed starter folder is
`~/Salir Prompt Studio/repository`. Browser recovery journals retain failed applied edits by project identity.
Local imports preserve tracked files and their current working changes, plus new owned prompt and shared-definition files; they do
not sweep unrelated untracked files, local Git hooks, configuration credentials, or the source's staged index
into a Studio commit. These recovery files are local data, not remote backups.

Each editor keeps its own browser recovery journal. Saving in one tab cannot erase another tab's pending edits.
Available journals from earlier editors can be recovered explicitly: Studio copies the selected backup into the
current editor and retains the original until you remove it. If browser storage fills up, keep the tab open and
download the recovered changes before closing it.

Separate running instances cannot replace a recovery snapshot they have not loaded. If another instance saves,
preserve any pending changes and restart to load that saved work before retrying. Saving briefly creates
`~/Salir Prompt Studio/repositories/projects.lock`. A process crash can leave this lock behind: close **all**
Prompt Studio processes before removing only `projects.lock`, then restart. Keep `projects.json`; it holds your work.

The portable archive uses `prompt-studio-project-files@1`: a project name and `files` entries with `path`,
`base64`, and optional regular/executable `mode`. Import validates all entries before replacing any active state.
It rejects traversal, Git metadata, invalid definitions, and duplicate paths.

## Current limits

- Open repositories must use ordinary Git layouts. Linked worktrees and symbolic links are rejected explicitly.
  For a local checkout with detached HEAD, choose an explicit Source branch or switch the checkout to a named branch first.
- GitHub publication needs an existing repository with a base commit, appropriate write access, and app access.
  There is no automatic fork or merge. A remote source change or occupied branch stops publication; preserve/export
  your work, reopen the latest repository, reconcile it, and publish a new branch.
- A successful branch push followed by failed PR creation is retryable without pushing again or duplicating the PR,
  even if the source branch advances, provided the published branch still contains the recorded commit. A removed
  or changed published branch is rejected instead of being recreated or overwritten.
- Project archives are limited to 32 MiB and 10,000 files, including multi-megabyte binary files under Node and Bun.
  Malformed HTTP request targets receive an error without stopping the local server.
  HTTPS repositories outside GitHub can be opened, but
  GitHub authorization is not forwarded to those hosts and PR publication is GitHub-only.
- Automated tests run on Linux. macOS and Windows binaries are built in CI but not exercised by the test suite.
  The route outcome test exercises real Git transport against a controlled repository, including partial
  publication, concurrent branch creation, and remote divergence.


