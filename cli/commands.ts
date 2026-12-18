/**
 * The CLI's pure argument parsing + result formatting (task #19): no I/O, no fetch — the whole
 * surface is table-testable. Each editor subcommand maps to a control command (ADR-236).
 * `formatResult` turns the JSON result into
 * the human output (`--json` prints the raw result instead).
 */

import { ANNOTATION_COLORS } from '@prompt-studio/control-protocol';

export type Transport = 'ws' | 'http';

export type McpAction =
  | { action: 'list' }
  | { action: 'register'; name: string; url: string; stdin: boolean; bearerEnv?: string }
  | { action: 'discover'; server: string };

export type ParsedCommand = ParsedFlags &
  (
    | { kind: 'mcp'; command: 'mcp'; args: McpAction }
    | { kind: 'command' | 'targets' | 'capabilities'; command: string; args: unknown }
  );

interface ParsedFlags {
  readonly json: boolean;
  readonly port: number;
  readonly token?: string;
  /** browserId of the tab to drive; omitted = the only ready tab. */
  readonly target?: string;
  readonly timeoutMs?: number;
  readonly transport: Transport;
  readonly reasoningSource?: { file: string } | { stdin: true };
}

export class CliUsageError extends Error {}

const DEFAULT_PORT = 5273;

interface CliOptions {
  blocks?: boolean;
  json: boolean;
  port: number;
  token?: string;
  variant?: string;
  file?: string;
  stdin: boolean;
  message?: string;
  from?: string;
  target?: string;
  timeoutMs?: number;
  transport: Transport;
  params?: string;
  bearerEnv?: string;
  quote?: string;
  start?: number;
  reasoning?: string;
  color?: string;
  review?: string;
}

function parseFlags(argv: readonly string[]): { flags: CliOptions; positional: string[] } {
  const flags: CliOptions = { json: false, port: DEFAULT_PORT, stdin: false, transport: 'ws' };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = (): string => {
      const value = argv[i + 1];
      if (value === undefined) throw new CliUsageError(`${arg} needs a value.`);
      i += 1;
      return value;
    };
    if (arg === '--json') flags.json = true;
    else if (arg === '--blocks') flags.blocks = true;
    else if (arg === '--port') {
      const value = Number(next());
      if (!Number.isInteger(value) || value < 1 || value > 65_535)
        throw new CliUsageError('--port needs a port number.');
      flags.port = value;
    } else if (arg === '--token') flags.token = next();
    else if (arg === '--variant') flags.variant = next();
    else if (arg === '--file') flags.file = next();
    else if (arg === '--stdin') flags.stdin = true;
    else if (arg === '--bearer-env') flags.bearerEnv = next();
    else if (arg === '--message' || arg === '-m') flags.message = next();
    else if (arg === '--from') flags.from = next();
    else if (arg === '--target') flags.target = next();
    else if (arg === '--params') flags.params = next();
    else if (arg === '--quote') flags.quote = next();
    else if (arg === '--reasoning') flags.reasoning = next();
    else if (arg === '--review') flags.review = next();
    else if (arg === '--color') flags.color = next();
    else if (arg === '--start') {
      const value = next();
      if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
        throw new CliUsageError('--start needs a non-negative integer.');
      flags.start = Number(value);
    } else if (arg === '--timeout') {
      const value = Number(next());
      if (!Number.isInteger(value) || value < 1 || value > 300_000) {
        throw new CliUsageError('--timeout needs milliseconds from 1 to 300000.');
      }
      flags.timeoutMs = value;
    } else if (arg === '--transport') {
      const value = next();
      if (value !== 'ws' && value !== 'http') throw new CliUsageError('--transport is ws or http.');
      flags.transport = value;
    } else if (arg.startsWith('--')) throw new CliUsageError(`Unknown flag "${arg}".`);
    else positional.push(arg);
  }
  return { flags, positional };
}

const USAGE = `Usage: ps <command> [args] [flags]

Studio commands (answered by the Studio itself):
  targets                                     list the open editor tabs (browserId, project, document, view)
  capabilities                                list the commands the Studio accepts, with their parameters

MCP settings (standalone Studio, no editor tab required):
  mcp list                                    list registered servers and tool counts
  mcp register <name> <url> [--stdin | --bearer-env VAR]
                                              save the server and discover tools, optionally reading a bearer token
  mcp discover <name-or-id>                   refresh the saved tool catalog

Standalone workspaces (run in one open tab, see "ps capabilities" for parameters):
  call listProjects                           list saved projects and identify the active one
  call openLocalProject --params JSON         open an authorized checkout by absolute path
  call previewClaudeStartup [--params JSON]   inspect startup and on-demand files for a launch folder
  call importClaudeStartup --params JSON      create a project from reviewed importParams
  call resumeProject --params JSON            resume a saved workspace by projectId
  call createPrompt --params JSON             create a standalone prompt by rootId and title
  call getContextGraph                        read saved sequences and revision
  call addContextStep --params JSON           start a sequence or append to an entryPoint
  call refreshProject --params JSON           preview, apply or roll back source changes

Editor commands (each runs in ONE open editor tab):
  docs                                        list every document in the catalog
  open <rootId> [--variant SYMBOL]            open a document in the editor
  read <rootId> [--variant SYMBOL]            print a document's text (working copy if open)
  edit <rootId> --file PATH | --stdin [-m MSG]  replace the OPEN document's text
  configs                                     list configurations (active marked)
  new-config <name> [--from BASELINE_ID]      create a configuration
  use-config <PROJECT_ID>                     switch the active configuration
  reset <rootId> [--variant SYMBOL]           reset the OPEN document to its shipped text
  history <rootId> [--variant SYMBOL]         the document's commits (newest first)
  sections <rootId> [--variant SYMBOL]        list the OPEN document's sections (id, title, nesting)
  section <rootId> <sectionId>                print one section's own body
  edit-section <rootId> <sectionId> --file PATH | --stdin [-m MSG]
                                              replace one section's own body
  reviews                                     list unresolved review comments across this project
  annotations <rootId>                        list applied highlights and reasoning
  annotation <rootId> <annotationId>          read one note
  create-annotation <rootId> --quote TEXT --reasoning TEXT [--start N] [--color COLOR] [--review open|resolved]
  update-annotation <rootId> <annotationId> [--quote TEXT] [--start N] [--reasoning TEXT] [--color COLOR] [--review open|resolved]
  delete-annotation <rootId> <annotationId>   delete a note and keep the prompt text
    Use --file PATH or --stdin in place of --reasoning TEXT. Colors include ${ANNOTATION_COLORS.join(', ')}.
    Repeated quotes need --start N (zero-based UTF-16 offset in the applied Markdown).
  design <rootId> [sectionId]                 print the design contracts of the prompt or of one section
  patterns                                    list the workflow patterns of the Design panel
  checks <rootId> [sectionId] [--blocks]      list checks and optional paragraph coverage
  findings <rootId>                           the latest automatic and AI-review findings, current or stale
  call <command> [--params JSON]              run any command from "ps capabilities" with JSON params

Flags:
  --json                 print the raw JSON result; a failure prints {"ok":false,"error":{...}} to stdout
  --target BROWSER_ID    the tab to drive (see "ps targets"); needed when several tabs are open
  --timeout MS           how long to wait for the tab (default 30000)
  --port N               Studio port (default 5273)
  --token T              control token (default: PROMPT_STUDIO_CONTROL_TOKEN, then the token file)
  --transport ws|http    ws (default) or the deprecated HTTP relay

Exit codes: 0 ok, 1 command failed, 2 usage, 3 cannot connect, 4 no/ambiguous target, 5 timeout or disconnect.
Editor commands require a running Studio and an open browser tab.`;

export function usage(): string {
  return USAGE;
}

/** Parses `argv` (without the node/bun binary + script path) into one control call. */
export function parseArgs(argv: readonly string[]): ParsedCommand {
  const { flags, positional } = parseFlags(argv);
  const [name, rootId, third] = positional;
  const documentArgs = (): { rootId: string; variantSymbol?: string } => {
    if (rootId === undefined) throw new CliUsageError(`${name} needs a document id — run "ps docs".`);
    return flags.variant === undefined ? { rootId } : { rootId, variantSymbol: flags.variant };
  };

  const annotationFields =
    flags.quote !== undefined ||
    flags.start !== undefined ||
    flags.reasoning !== undefined ||
    flags.color !== undefined ||
    flags.review !== undefined;
  if (annotationFields && name !== 'create-annotation' && name !== 'update-annotation')
    throw new CliUsageError(
      'Use --quote, --start, --reasoning, --color and --review with create-annotation or update-annotation.',
    );
  if (flags.bearerEnv !== undefined && (name !== 'mcp' || rootId !== 'register'))
    throw new CliUsageError('Use --bearer-env with mcp register.');
  switch (name) {
    case 'mcp': {
      if (flags.target || flags.file || flags.params || flags.variant || flags.message || flags.from)
        throw new CliUsageError('Remove editor flags when managing MCP servers.');
      const base = { ...flags2Parsed(flags), kind: 'mcp', command: 'mcp' } as const;
      if (rootId === 'register') {
        const url = positional[3]?.trim();
        if (!third?.trim() || !url || positional.length !== 4)
          throw new CliUsageError('Usage: mcp register <name> <url> [--stdin | --bearer-env VAR]');
        if (flags.bearerEnv !== undefined && (flags.stdin || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(flags.bearerEnv)))
          throw new CliUsageError('Choose --stdin or --bearer-env with a valid environment variable name.');
        return {
          ...base,
          args: { action: 'register', name: third.trim(), url, stdin: flags.stdin, bearerEnv: flags.bearerEnv },
        };
      }
      if (flags.stdin) throw new CliUsageError('Use --stdin with mcp register.');
      if (rootId === 'list' && positional.length === 2) return { ...base, args: { action: 'list' } };
      if (rootId === 'discover' && third?.trim() && positional.length === 3)
        return { ...base, args: { action: 'discover', server: third.trim() } };
      throw new CliUsageError('Usage: mcp list | mcp register <name> <url> | mcp discover <name-or-id>');
    }
    case 'targets':
      return { ...flags2Parsed(flags), kind: 'targets', command: 'targets', args: {} };
    case 'capabilities':
      return { ...flags2Parsed(flags), kind: 'capabilities', command: 'capabilities', args: {} };
    case 'docs':
      return { command: 'listDocuments', args: {}, ...flags2Parsed(flags) };
    case 'open':
      return { command: 'openDocument', args: documentArgs(), ...flags2Parsed(flags) };
    case 'read':
      return { command: 'readDocument', args: documentArgs(), ...flags2Parsed(flags) };
    case 'edit': {
      const args = documentArgs();
      if (flags.file === undefined && !flags.stdin) {
        throw new CliUsageError('edit needs --file PATH or --stdin.');
      }
      return {
        command: 'editDocument',
        args: { ...args, source: flags.file ?? 'stdin', message: flags.message },
        ...flags2Parsed(flags),
      };
    }
    case 'configs':
      return { command: 'listConfigurations', args: {}, ...flags2Parsed(flags) };
    case 'new-config': {
      if (rootId === undefined) throw new CliUsageError('new-config needs a name.');
      return {
        command: 'createConfiguration',
        args: { name: rootId, fromBaseline: flags.from ?? 'default' },
        ...flags2Parsed(flags),
      };
    }
    case 'use-config': {
      if (rootId === undefined) throw new CliUsageError('use-config needs a project id — run "ps configs".');
      return { command: 'switchConfiguration', args: { projectId: rootId }, ...flags2Parsed(flags) };
    }
    case 'reset':
      return { command: 'resetDocument', args: documentArgs(), ...flags2Parsed(flags) };
    case 'history':
      return { command: 'history', args: documentArgs(), ...flags2Parsed(flags) };
    case 'sections':
      return { command: 'listSections', args: documentArgs(), ...flags2Parsed(flags) };
    case 'section':
    case 'edit-section': {
      const args = documentArgs();
      if (third === undefined) throw new CliUsageError(`${name} needs a section id — run "ps sections ${rootId}".`);
      if (name === 'section') {
        return { command: 'readSection', args: { ...args, sectionId: third }, ...flags2Parsed(flags) };
      }
      if (flags.file === undefined && !flags.stdin)
        throw new CliUsageError('edit-section needs --file PATH or --stdin.');
      return {
        command: 'editSection',
        args: { ...args, sectionId: third, source: flags.file ?? 'stdin', message: flags.message },
        ...flags2Parsed(flags),
      };
    }
    case 'reviews':
      if (positional.length !== 1) throw new CliUsageError('Usage: ps reviews');
      return { command: 'readEditorResource', args: { resource: 'reviews' }, ...flags2Parsed(flags) };
    case 'annotations':
      if (positional.length > 2)
        throw new CliUsageError('Use "ps annotation <rootId> <annotationId>" to read one note.');
      return { command: 'listAnnotations', args: documentArgs(), ...flags2Parsed(flags) };
    case 'annotation':
    case 'delete-annotation':
    case 'create-annotation':
    case 'update-annotation': {
      const args = documentArgs();
      const create = name === 'create-annotation';
      if (!create && !third)
        throw new CliUsageError(`${name} needs an annotation id — run "ps annotations ${rootId}".`);
      if (positional.length > (create ? 2 : 3)) throw new CliUsageError(`Unexpected argument for ${name}.`);
      if (name === 'annotation' || name === 'delete-annotation')
        return {
          command: name === 'annotation' ? 'readAnnotation' : 'deleteAnnotation',
          args: { ...args, annotationId: third },
          ...flags2Parsed(flags),
        };
      if ([flags.reasoning !== undefined, flags.file !== undefined, flags.stdin].filter(Boolean).length > 1)
        throw new CliUsageError('Choose just one of --reasoning, --file or --stdin.');
      if (flags.color !== undefined && !ANNOTATION_COLORS.some((color) => color === flags.color))
        throw new CliUsageError(`--color must be one of ${ANNOTATION_COLORS.join(', ')}.`);
      if (flags.review !== undefined && flags.review !== 'open' && flags.review !== 'resolved')
        throw new CliUsageError('--review must be open or resolved.');
      const reasoningSource =
        flags.file !== undefined ? { file: flags.file } : flags.stdin ? { stdin: true as const } : undefined;
      if (create && (!flags.quote?.trim() || (!flags.reasoning?.trim() && !reasoningSource)))
        throw new CliUsageError('create-annotation needs --quote and one of --reasoning, --file or --stdin.');
      if (!annotationFields && !reasoningSource)
        throw new CliUsageError(
          'update-annotation needs a change to the reasoning, color, review state or highlighted text.',
        );
      return {
        ...flags2Parsed(flags),
        command: create ? 'createAnnotation' : 'updateAnnotation',
        args: {
          ...args,
          ...(!create && { annotationId: third }),
          ...(flags.quote !== undefined && { quote: flags.quote }),
          ...(flags.start !== undefined && { start: flags.start }),
          ...(flags.review !== undefined && { review: flags.review }),
          ...(flags.color !== undefined && { color: flags.color }),
          ...(flags.reasoning !== undefined && { reasoning: flags.reasoning }),
        },
        reasoningSource,
      };
    }
    case 'design': {
      const args = documentArgs();
      return {
        command: 'getDesign',
        args: third === undefined ? args : { ...args, sectionId: third },
        ...flags2Parsed(flags),
      };
    }
    case 'checks': {
      const args = documentArgs();
      return {
        command: 'listChecks',
        args: {
          ...args,
          ...(third !== undefined && { sectionId: third }),
          ...(flags.blocks && { blockCoverage: true }),
        },
        ...flags2Parsed(flags),
      };
    }
    case 'findings':
      return { command: 'getFindings', args: documentArgs(), ...flags2Parsed(flags) };
    case 'patterns':
      return { command: 'listWorkflowPatterns', args: {}, ...flags2Parsed(flags) };
    case 'call': {
      if (rootId === undefined) throw new CliUsageError('call needs a command name — run "ps capabilities".');
      let params: unknown = {};
      if (flags.params !== undefined) {
        try {
          params = JSON.parse(flags.params);
        } catch {
          throw new CliUsageError('--params needs a JSON object.');
        }
        if (typeof params !== 'object' || params === null || Array.isArray(params)) {
          throw new CliUsageError('--params needs a JSON object.');
        }
      }
      return { command: rootId, args: params, ...flags2Parsed(flags) };
    }
    case 'help':
    case undefined:
      throw new CliUsageError(USAGE);
    default:
      throw new CliUsageError(`Unknown command "${name}".\n\n${USAGE}`);
  }
}

function flags2Parsed(flags: CliOptions): ParsedFlags & { kind: 'command' } {
  return {
    kind: 'command',
    json: flags.json,
    port: flags.port,
    transport: flags.transport,
    ...(flags.token !== undefined ? { token: flags.token } : {}),
    ...(flags.target !== undefined ? { target: flags.target } : {}),
    ...(flags.timeoutMs !== undefined ? { timeoutMs: flags.timeoutMs } : {}),
  };
}

/** Human-readable list of open editor tabs (`ps targets`). */
export function formatTargets(
  targets: readonly {
    browserId: string;
    ready: boolean;
    projectName: string | null;
    documentId: string | null;
    view: string | null;
    unresolvedComments?: number;
  }[],
): string {
  if (targets.length === 0) return '(no editor tab is connected)';
  return targets
    .map(
      (target) =>
        `${target.browserId}  ${target.ready ? 'ready' : 'loading'}  ${target.projectName ?? '-'}  ${target.documentId ?? '-'}${target.view === null ? '' : ` (${target.view})`}${(target.unresolvedComments ?? 0) > 0 ? `  ${target.unresolvedComments} unresolved` : ''}`,
    )
    .join('\n');
}

/** Human-readable command list (`ps capabilities`). */
export function formatCapabilities(
  commands: readonly { name: string; description: string; completionLevels: readonly string[] }[],
): string {
  const width = Math.max(...commands.map((command) => command.name.length), 4);
  return commands
    .map((command) => `${command.name.padEnd(width)}  ${command.description}  [${command.completionLevels.join(', ')}]`)
    .join('\n');
}

interface ReviewComment {
  rootId: string;
  sectionId?: string;
  id: string;
  quote: string;
  reasoning: string;
}

function reviewLocation(comment: ReviewComment) {
  return comment.sectionId ? `${comment.rootId}/${comment.sectionId}` : comment.rootId;
}

export function reviewSummary(result: unknown): string | undefined {
  const comments = (result as { comments?: ReviewComment[] } | null)?.comments;
  if (!Array.isArray(comments) || !comments.length) return;
  const locations = [...new Set(comments.map(reviewLocation))];
  const shown = locations.slice(0, 3).join(', ') + (locations.length > 3 ? ', …' : '');
  return `${comments.length} unresolved review comment${comments.length === 1 ? '' : 's'} in ${shown}. Run "ps reviews" for details.`;
}

/** Human-readable rendering of one command's result (`--json` callers never get here). */
export function formatResult(command: string, result: unknown): string {
  switch (command) {
    case 'readEditorResource': {
      const comments = (result as { comments?: ReviewComment[] } | null)?.comments;
      if (!Array.isArray(comments)) return JSON.stringify(result, null, 2);
      return (
        comments
          .map((comment) => `${reviewLocation(comment)}  ${comment.id}\n> ${comment.quote}\n${comment.reasoning}`)
          .join('\n\n') || '(no unresolved review comments)'
      );
    }
    case 'listDocuments': {
      const rows = result as Array<{ id: string; title: string; loadability: string }>;
      const width = Math.max(...rows.map((row) => row.id.length), 3);
      return rows.map((row) => `${row.id.padEnd(width)}  ${row.title}  (${row.loadability})`).join('\n');
    }
    case 'readDocument': {
      const body = result as { rootId: string; text: string; source: string };
      return `${body.text}\n\n— ${body.rootId} (${body.source})`;
    }
    case 'listConfigurations': {
      const body = result as { activeProjectId: string; projects: Array<{ id: string; name: string }> };
      return body.projects
        .map((project) => `${project.id === body.activeProjectId ? '*' : ' '} ${project.id.padEnd(24)} ${project.name}`)
        .join('\n');
    }
    case 'listSections': {
      const body = result as { sections: Array<{ id: string; title: string; depth: number; delimiter: string }> };
      if (body.sections.length === 0) return '(no sections)';
      return body.sections
        .map((section) => `${'  '.repeat(section.depth - 1)}${section.id}  ${section.title}  (${section.delimiter})`)
        .join('\n');
    }
    case 'readSection':
      return (result as { body: string }).body;
    case 'listWorkflowPatterns':
      return (result as Array<{ id: string; name: string; description: string }>)
        .map((pattern) => `${pattern.id.padEnd(12)}  ${pattern.name} — ${pattern.description}`)
        .join('\n');
    case 'history': {
      const commits = result as Array<{ id: string; message: string; timestampMs: number }>;
      if (commits.length === 0) return '(no commits)';
      return commits
        .map(
          (commit) =>
            `${commit.id.slice(0, 7)}  ${new Date(commit.timestampMs).toISOString().slice(0, 16).replace('T', ' ')}  ${commit.message}`,
        )
        .join('\n');
    }
    default:
      return JSON.stringify(result, null, 2);
  }
}
