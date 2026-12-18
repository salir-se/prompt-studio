import { ANNOTATION_COLORS } from '@prompt-studio/control-protocol';
import { z } from 'zod';

/**
 * The MCP tool table (task #20): one tool per control-API command (ADR-236), so an LLM can read
 * and edit the OPEN prompt-studio editor — list documents, open/read/edit, manage
 * configurations, inspect history. Table-driven: `TOOLS` is the single source both for
 * registration (index.ts) and for the tests.
 *
 * zod appears ONLY as the MCP SDK's input-schema language (its `registerTool` contract) — this
 * is SDK plumbing, not a repo validation boundary; the studio itself re-validates every command
 * server-side (app-commands.ts), so a malformed tool argument still fails safely there.
 */

/**
 * Injectable command caller so tests drive the table without a studio. `browserId` is passed only when the
 * tool input names one.
 */
export type CommandCaller = (command: string, args?: unknown, browserId?: string) => Promise<unknown>;

/** The pseudo-command of `list_targets`: answered by the Studio gateway, not by a tab. */
export const LIST_TARGETS_COMMAND = 'targets.list';

const browserIdArg = {
  browserId: z
    .string()
    .optional()
    .describe('The editor tab to drive (from list_targets). Needed only when more than one tab is open.'),
};

const documentArgs = {
  ...browserIdArg,
  rootId: z.string().describe('Document id — discover with list_documents'),
  variantSymbol: z
    .string()
    .optional()
    .describe('Variant symbol for variant-resolved documents (the error names the options)'),
};

const annotationId = z.string().min(1).describe('The id returned by list_annotations or create_annotation.');
const quote = z.string().min(1).describe('Exact text from read_document, including whitespace.');
const reasoning = z.string().min(1).describe('Review feedback or why the highlighted passage matters.');
const highlightArgs = {
  review: z
    .enum(['open', 'resolved'])
    .optional()
    .describe(
      'Set open to request review or reopen a comment, resolved to close it. Omit on creation for a reasoning note.',
    ),
  start: z.number().int().nonnegative().optional().describe('Zero-based UTF-16 offset. Required for repeated quotes.'),
  color: z.enum(ANNOTATION_COLORS).optional(),
};
const sectionIdArg = z
  .string()
  .describe('Section id from list_sections (for example "role"). Ids can change after a section is renamed.');
const designScopeArg = z
  .string()
  .optional()
  .describe('A section id from list_sections (or its xml tag). Leave it out for the whole prompt');
const commitMessageArg = z.string().optional().describe('Commit message shown in History');
const evaluationArgs = {
  ...documentArgs,
  suiteId: z.string().min(1).describe('Saved suite id from list_suites.'),
  allowPaidRun: z
    .literal(true)
    .describe('Pass true only after the person has authorized calling their configured model.'),
};

export interface ToolDefinition {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly inputSchema: Record<string, import('zod').ZodTypeAny>;
  readonly command: string;
  /** Maps the (already zod-validated) tool input onto the control command's args. */
  readonly toArgs: (input: Record<string, unknown>) => unknown;
}

export const TOOLS: readonly ToolDefinition[] = [
  {
    name: 'list_projects',
    title: 'List saved projects',
    description: 'List saved Studio workspaces, including the active project. Use these ids for resume_project.',
    inputSchema: { ...browserIdArg },
    command: 'listProjects',
    toArgs: (input) => input,
  },
  {
    name: 'open_local_project',
    title: 'Open a local checkout',
    description:
      'Open a separate working copy of a local Git checkout. Only use an absolute path explicitly authorized by the user.',
    inputSchema: { ...browserIdArg, path: z.string().min(1) },
    command: 'openLocalProject',
    toArgs: (input) => input,
  },
  {
    name: 'resume_project',
    title: 'Resume a saved project',
    description: 'Switch to a saved Studio workspace by projectId. This does not refresh its source files.',
    inputSchema: { ...browserIdArg, projectId: z.string().min(1) },
    command: 'resumeProject',
    toArgs: (input) => input,
  },
  {
    name: 'preview_claude_startup',
    title: 'Preview Claude Code startup',
    description:
      'List importable project files at startup and on demand. Omit folder for the default launch folder. Review importParams before importing.',
    inputSchema: { ...browserIdArg, folder: z.string().optional() },
    command: 'previewClaudeStartup',
    toArgs: (input) => input,
  },
  {
    name: 'import_claude_startup',
    title: 'Import Claude Code startup',
    description:
      'Create a separate Studio project with the reviewed files and loading sequence. Pass the exact importParams returned by the preview.',
    inputSchema: {
      ...browserIdArg,
      projectId: z.string().min(1),
      revision: z.number().int().nonnegative(),
      folder: z.string(),
      paths: z.array(z.string().min(1)),
    },
    command: 'importClaudeStartup',
    toArgs: (input) => input,
  },
  {
    name: 'create_prompt',
    title: 'Create a standalone prompt',
    description: 'Create and open a standalone system prompt with a new rootId. Use edit_document to fill it in.',
    inputSchema: { ...browserIdArg, rootId: z.string().min(1), title: z.string().min(1) },
    command: 'createPrompt',
    toArgs: (input) => input,
  },
  {
    name: 'get_context_graph',
    title: 'Read the saved context graph',
    description:
      'Read saved entry points, ordered sequences and branches, including the projectId and revision for add_context_step.',
    inputSchema: { ...browserIdArg },
    command: 'getContextGraph',
    toArgs: (input) => input,
  },
  {
    name: 'add_context_step',
    title: 'Add a context step',
    description:
      'Append an unused document to the sequence starting at entryPoint. Omit entryPoint to start a new sequence. Only the Studio plan changes.',
    inputSchema: {
      ...browserIdArg,
      projectId: z.string().min(1),
      revision: z.number().int().nonnegative(),
      rootId: z.string().min(1),
      entryPoint: z.string().min(1).optional(),
    },
    command: 'addContextStep',
    toArgs: (input) => input,
  },
  {
    name: 'refresh_project',
    title: 'Refresh from Git and disk',
    description:
      'Preview incoming changes. Apply explicit decisions using the preview token or roll back using the latest history token.',
    inputSchema: {
      ...browserIdArg,
      action: z.enum(['preview', 'apply', 'rollback']),
      prefix: z.string().min(1).optional(),
      previous: z.string().min(40).optional(),
      token: z.string().min(64).optional(),
      decisions: z
        .array(
          z
            .object({
              source: z.string().min(1),
              choice: z.enum(['keep', 'source', 'git', 'manual', 'remove']),
              text: z.string().optional(),
            })
            .strict(),
        )
        .optional(),
    },
    command: 'refreshProject',
    toArgs: (input) => input,
  },
  {
    name: 'list_documents',
    title: 'List documents',
    description:
      'Every editable document in the studio catalog (agent prompts, fragments, skills) with its loadability.',
    inputSchema: { ...browserIdArg },
    command: 'listDocuments',
    toArgs: () => ({}),
  },
  {
    name: 'open_document',
    title: 'Open a document',
    description:
      'Open a document in the editor tab. Edits and resets apply to the OPEN document, so open before editing. Variant-resolved documents need variantSymbol.',
    inputSchema: documentArgs,
    command: 'openDocument',
    toArgs: (input) => input,
  },
  {
    name: 'read_document',
    title: 'Read a document',
    description: "A document's text — the working copy when it is open in the editor, otherwise the shipped text.",
    inputSchema: documentArgs,
    command: 'readDocument',
    toArgs: (input) => input,
  },
  {
    name: 'edit_document',
    title: 'Edit a document',
    description:
      "Replace the OPEN document's whole text (open_document first). Lands through the editor's transactional write path as an auto-commit with the given message.",
    inputSchema: {
      ...documentArgs,
      text: z.string().describe('The complete new document text'),
      message: z.string().optional(),
    },
    command: 'editDocument',
    toArgs: (input) => input,
  },
  {
    name: 'list_configurations',
    title: 'List configurations',
    description: 'The prompt configurations (projects) with the active one marked.',
    inputSchema: { ...browserIdArg },
    command: 'listConfigurations',
    toArgs: () => ({}),
  },
  {
    name: 'create_configuration',
    title: 'Create a configuration',
    description: 'Create a new configuration, optionally seeded from a reference baseline (e.g. repository).',
    inputSchema: { ...browserIdArg, name: z.string(), fromBaseline: z.string().optional() },
    command: 'createConfiguration',
    toArgs: (input) => input,
  },
  {
    name: 'switch_configuration',
    title: 'Switch configuration',
    description:
      "Make another configuration active (projectId from list_configurations). Switching replaces the working text with that configuration's heads.",
    inputSchema: { ...browserIdArg, projectId: z.string() },
    command: 'switchConfiguration',
    toArgs: (input) => input,
  },
  {
    name: 'reset_document',
    title: 'Reset a document',
    description: 'Reset the OPEN document to its shipped text as an append-only commit (open_document first).',
    inputSchema: documentArgs,
    command: 'resetDocument',
    toArgs: (input) => input,
  },
  {
    name: 'history',
    title: 'Document history',
    description:
      "The OPEN configuration's commits for a document, newest first (baseline seeds, edits, resets, restores).",
    inputSchema: documentArgs,
    command: 'history',
    toArgs: (input) => input,
  },
  {
    name: 'list_sections',
    title: 'List sections',
    description:
      'The sections of the OPEN document (open_document first), in document order: id, title, depth, parentId, index among siblings, delimiter kind (xml-tag, atx-heading, caps-label), childIds and the {{variables}} each uses. Call this before any other section tool to get ids; call it again after inserting, moving or removing sections.',
    inputSchema: documentArgs,
    command: 'listSections',
    toArgs: (input) => input,
  },
  {
    name: 'read_section',
    title: 'Read a section',
    description:
      "One section's OWN body (its text without the heading or tags and without its sub-sections), plus its place in the tree. Use it instead of read_document when you will change one section.",
    inputSchema: { ...documentArgs, sectionId: sectionIdArg },
    command: 'readSection',
    toArgs: (input) => input,
  },
  {
    name: 'edit_section',
    title: 'Edit a section',
    description:
      "Replace one section's OWN body. The heading/tags, its sub-sections and every other section stay byte-identical. Saved as one commit; the person sees the graph and outline update live. Prefer this over edit_document for a change to one section.",
    inputSchema: {
      ...documentArgs,
      sectionId: sectionIdArg,
      body: z.string().describe('The new body, without the heading or tags'),
      message: commitMessageArg,
    },
    command: 'editSection',
    toArgs: (input) => input,
  },
  {
    name: 'insert_section',
    title: 'Insert a section',
    description:
      'Insert a new section after an existing one (position "after", a sibling in the same style) or as its first sub-section (position "firstChild", an <tag> section). Returns the new section id. Saved as one commit.',
    inputSchema: {
      ...documentArgs,
      sectionId: sectionIdArg.describe('The section to insert after, or under'),
      position: z.enum(['after', 'firstChild']).optional().describe('Default: after'),
      tag: z.string().describe('Name of the new section: letters, digits and _, starting with a letter'),
      body: z.string().optional().describe('Body of the new section. Default: a placeholder line to replace'),
      message: commitMessageArg,
    },
    command: 'insertSection',
    toArgs: (input) => input,
  },
  {
    name: 'move_section',
    title: 'Move a section',
    description:
      'Move a section one place up or down among its siblings, together with its sub-sections. Fails when it is already first or last. Saved as one commit.',
    inputSchema: { ...documentArgs, sectionId: sectionIdArg, direction: z.enum(['up', 'down']) },
    command: 'moveSection',
    toArgs: (input) => input,
  },
  {
    name: 'remove_section',
    title: 'Remove a section',
    description:
      'Remove a section and its sub-sections from the open document. Saved as one commit, so the person can undo it or restore it from History.',
    inputSchema: { ...documentArgs, sectionId: sectionIdArg },
    command: 'removeSection',
    toArgs: (input) => input,
  },
  {
    name: 'list_annotations',
    title: 'List reasoning notes and review comments',
    description:
      'List applied annotations on the open project prompt, including section IDs, quotes, reasoning, attachment and review status. Review comments are open or resolved.',
    inputSchema: documentArgs,
    command: 'listAnnotations',
    toArgs: (input) => input,
  },
  {
    name: 'read_annotation',
    title: 'Read a reasoning note',
    description: 'Read an applied annotation by id on the open prompt, including its reasoning and attachment status.',
    inputSchema: { ...documentArgs, annotationId },
    command: 'readAnnotation',
    toArgs: (input) => input,
  },
  {
    name: 'create_annotation',
    title: 'Add a reasoning note or review comment',
    description:
      'Highlight an exact quote in the open project prompt. Pass review set to open to request changes. Only ordinary reasoning notes inform optional AI review. Default color is amber.',
    inputSchema: { ...documentArgs, quote, reasoning, ...highlightArgs },
    command: 'createAnnotation',
    toArgs: (input) => input,
  },
  {
    name: 'update_annotation',
    title: 'Update a reasoning note',
    description:
      'Resolve or reopen a comment with review, change reasoning or color, or reattach an annotation by supplying a new quote or start. Omitted fields are preserved. Leaves prompt text unchanged.',
    inputSchema: {
      ...documentArgs,
      annotationId,
      quote: quote.optional(),
      reasoning: reasoning.optional(),
      ...highlightArgs,
    },
    command: 'updateAnnotation',
    toArgs: (input) => input,
  },
  {
    name: 'delete_annotation',
    title: 'Delete a reasoning note',
    description: 'Delete one annotation and its reasoning from the open project prompt. Keeps the highlighted text.',
    inputSchema: { ...documentArgs, annotationId },
    command: 'deleteAnnotation',
    toArgs: (input) => input,
  },
  {
    name: 'get_design',
    title: 'Get a design',
    description:
      'The design contracts of the OPEN prompt (whole prompt, or one section with sectionId): input contract (free-text or json with JSON Schema), Mermaid workflow, output contract (freeform, tool-call or json with JSON Schema), plus the readiness issues the person sees in Design. Call before set_design. Only prompts created or adopted in Prompt Studio have a design.',
    inputSchema: { ...documentArgs, sectionId: designScopeArg },
    command: 'getDesign',
    toArgs: (input) => input,
  },
  {
    name: 'set_design',
    title: 'Set a design',
    description:
      "Change the input contract, workflow and/or output contract of the whole prompt or of one section, and save it as a new design version. Checked like the Design panel's Save: an invalid contract, an example that does not match its JSON Schema, a readiness issue or a workflow Mermaid cannot render fails with invalid_input and the validator's messages, and nothing is saved. The Design panel opens on the changed scope. Omitted fields stay as they are.",
    inputSchema: {
      ...documentArgs,
      sectionId: designScopeArg,
      input: z
        .record(z.string(), z.unknown())
        .optional()
        .describe('{ kind: "free-text", description } or { kind: "json", description, jsonSchema, examples: [...] }'),
      workflow: z
        .string()
        .optional()
        .describe('A Mermaid flowchart, e.g. "flowchart LR\n  Message --> Lookup --> Reply"'),
      output: z
        .record(z.string(), z.unknown())
        .optional()
        .describe(
          '{ kind: "freeform", description } | { kind: "tool-call", description, requiredToolName } | { kind: "json", description, jsonSchema, examples: [...] }',
        ),
    },
    command: 'setDesign',
    toArgs: (input) => input,
  },
  {
    name: 'verify_sample',
    title: 'Verify a JSON sample',
    description:
      'Check a JSON sample (for example a model reply) against the scope\'s JSON output contract, or its input contract with contract "input" — the Design panel\'s Verify sample. Returns valid and the schema errors. Changes nothing.',
    inputSchema: {
      ...documentArgs,
      sectionId: designScopeArg,
      sample: z.string().describe('The JSON text to check'),
      contract: z.enum(['output', 'input']).optional().describe('Default: output'),
    },
    command: 'verifySample',
    toArgs: (input) => input,
  },
  {
    name: 'list_workflow_patterns',
    title: 'List workflow patterns',
    description:
      "The Design panel's workflow patterns (direct prompt, agent with tools, sequential, parallel, routing, handoff, review, …): id, name, when to use it, and its Mermaid graph. Use with apply_workflow_pattern.",
    inputSchema: { ...browserIdArg },
    command: 'listWorkflowPatterns',
    toArgs: () => ({}),
  },
  {
    name: 'apply_workflow_pattern',
    title: 'Apply a workflow pattern',
    description:
      "Set the workflow of the whole prompt or of one section to a pattern's Mermaid graph (patternId from list_workflow_patterns) and save the design. It only records the workflow; nothing is executed. Edit the graph afterwards with set_design.",
    inputSchema: { ...documentArgs, sectionId: designScopeArg, patternId: z.string() },
    command: 'applyWorkflowPattern',
    toArgs: (input) => input,
  },
  {
    name: 'list_checks',
    title: 'List checks',
    description:
      'The automatic checks and AI review criteria of the OPEN prompt per scope (sectionId null = whole prompt, else a section), with state "saved" or "proposed" and where each comes from (authored, studio, derived from design, platform). Call before propose_check so you do not propose a duplicate.',
    inputSchema: {
      ...documentArgs,
      sectionId: designScopeArg,
      blockCoverage: z
        .boolean()
        .optional()
        .describe(
          'Include paragraph-level rationale, criterion and exact check links, including missing and changed coverage.',
        ),
    },
    command: 'listChecks',
    toArgs: (input) => input,
  },
  {
    name: 'run_checks',
    title: 'Run automatic checks',
    description:
      "Run the OPEN prompt's automatic checks — the Verify button — and return the findings (severity, message, rule, section). Checks the applied prompt in the background during an edit. Otherwise opens Verify → Findings. Free and fast. Never starts paid AI review.",
    inputSchema: documentArgs,
    command: 'runChecks',
    toArgs: (input) => input,
  },
  {
    name: 'get_findings',
    title: 'Get findings',
    description:
      'The latest automatic findings and the AI review results per scope, each with freshness: "current" (matches the current text and checks), "stale" (from an older version) or "none"/"not-checked". AI review is started only by the person in Verify → AI review; this tool reads its results. Changes nothing.',
    inputSchema: documentArgs,
    command: 'getFindings',
    toArgs: (input) => input,
  },
  {
    name: 'propose_check',
    title: 'Propose a check',
    description:
      'Propose an automatic check (kind "rule", e.g. { kind: "required-tool", name: "lookup_order" }, { kind: "required-output-literal", literal: "order_id" }, { kind: "valid-json-output" }) or an AI review criterion (kind "criterion" with a statement) for the whole prompt or one section. It is NOT saved: it appears in Verify → Checks & criteria marked Proposed, and the person accepts, edits or rejects it. Returns proposalId with status "proposed"; poll get_proposal_status for the decision.',
    inputSchema: {
      ...documentArgs,
      sectionId: designScopeArg,
      kind: z.enum(['rule', 'criterion']),
      rule: z
        .record(z.string(), z.unknown())
        .optional()
        .describe('For kind "rule": the check, { kind, …fields, severity?, enforcement? }'),
      statement: z.string().optional().describe('For kind "criterion": what the AI reviewer should assess'),
      severity: z.enum(['info', 'warning', 'error']).optional().describe('For a criterion. Default: warning'),
    },
    command: 'proposeCheck',
    toArgs: (input) => input,
  },
  {
    name: 'get_proposal_status',
    title: 'Get proposal status',
    description:
      'Whether the person accepted a proposed check as proposed ("accepted"), changed it before saving ("edited", with the saved version), rejected it ("rejected"), or has not decided ("pending"). Check the same editor tab and project after a reload.',
    inputSchema: { ...browserIdArg, proposalId: z.string().describe('From propose_check') },
    command: 'getProposalStatus',
    toArgs: (input) => input,
  },
  {
    name: 'save_suite',
    title: 'Save a test suite',
    description:
      'Create or replace all cases in a local suite for the open prompt. Reuse stable suite and case IDs for updates. No model calls.',
    inputSchema: {
      ...documentArgs,
      suiteId: z.string().min(1).max(200),
      name: z.string().min(1).max(200),
      revision: z.number().int().nonnegative().optional().describe('Expected project revision from list_suites.'),
      cases: z
        .array(
          z.strictObject({
            id: z.string().min(1).max(200),
            name: z.string().min(1).max(200),
            inputs: z.record(z.string(), z.string()),
            userMessage: z.string(),
            expected: z.string().optional(),
            checks: z.strictObject({
              contains: z.array(z.string().min(1)).optional(),
              notContains: z.array(z.string().min(1)).optional(),
              equals: z.string().optional(),
              json: z.boolean().optional(),
            }),
          }),
        )
        .min(1)
        .max(20),
    },
    command: 'saveSuite',
    toArgs: (input) => input,
  },
  {
    name: 'list_suites',
    title: 'List saved test suites',
    description: 'List the saved suites and their test cases for the open prompt without making model calls.',
    inputSchema: documentArgs,
    command: 'listSuites',
    toArgs: (input) => input,
  },
  {
    name: 'run_suite',
    title: 'Run a saved test suite',
    description:
      'Run a saved suite against the open prompt with the configured model. This can cost money. Returns an id for get_evaluation_results.',
    inputSchema: evaluationArgs,
    command: 'runSuite',
    toArgs: (input) => input,
  },
  {
    name: 'get_evaluation_results',
    title: 'Get evaluation results',
    description: 'Read the saved evaluation status and per-case check results. Does not make model calls.',
    inputSchema: { ...documentArgs, evaluationId: z.string().uuid().describe('From run_suite or compare_versions.') },
    command: 'getEvaluationResults',
    toArgs: (input) => input,
  },
  {
    name: 'compare_versions',
    title: 'Compare prompt versions',
    description:
      'Run a saved suite on two Git tags, or a tag and the current draft. This can cost money. Returns an id for get_evaluation_results.',
    inputSchema: {
      ...evaluationArgs,
      baselineTag: z.string().min(1).describe('The baseline Git tag name.'),
      candidateTag: z.string().min(1).optional().describe('A second Git tag name. Omit to use the current draft.'),
    },
    command: 'compareVersions',
    toArgs: (input) => input,
  },
  {
    name: 'list_targets',
    title: 'List editor tabs',
    description:
      'The open Prompt Studio editor tabs: browserId, whether each is ready, its project, open document, view and unresolvedComments count when positive. Read the reviews resource or list_documents to locate feedback. Use a browserId on other tools when several tabs are open.',
    inputSchema: {},
    command: LIST_TARGETS_COMMAND,
    toArgs: () => ({}),
  },
];

/**
 * The executor for one tool, bound to a command caller — what `registerTool` hands MCP. Results
 * become MCP text content: a `read_document` result's text is returned as-is (an LLM reads the
 * prompt, not JSON-escaped prose); everything else is pretty-printed JSON.
 */
export function toolExecutor(
  tool: ToolDefinition,
  call: CommandCaller,
): (input: Record<string, unknown>) => Promise<{ content: Array<{ type: 'text'; text: string }> }> {
  return async (input) => {
    const { browserId, ...rest } = input;
    const args = tool.toArgs(rest);
    const result =
      typeof browserId === 'string' ? await call(tool.command, args, browserId) : await call(tool.command, args);
    const text =
      tool.command === 'readDocument' && typeof (result as { text?: unknown })?.text === 'string'
        ? (result as { text: string }).text
        : JSON.stringify(result, null, 2);
    return { content: [{ type: 'text', text }] };
  };
}
