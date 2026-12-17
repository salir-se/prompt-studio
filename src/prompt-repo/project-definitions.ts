import { PROMPT_PLACEHOLDER_RE, type PromptDesign } from '@prompt-studio/prompts';
import { type } from 'arktype';
import { isInsidePromptRepo } from './layout';

const sourceFile = type('string > 0').narrow(
  (value) =>
    isInsidePromptRepo(value) &&
    !value.includes('\\') &&
    !value.includes(':') &&
    !value.includes('\0') &&
    !value.toLowerCase().split('/').includes('.git'),
);
const documentSources = type({ '[string]': sourceFile.array() });

const documentId = type(/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/);
export function isContextMarkdown(path: string) {
  return /\.md$/i.test(path) && sourceFile.allows(path) && !path.toLowerCase().split('/').includes('.prompt-studio');
}
const contextId = documentId.or(
  type('string').narrow((value) => value.startsWith('file:') && isContextMarkdown(value.slice(5))),
);
const contextGraph = type({
  '+': 'reject',
  entryPoints: contextId.array().atLeastLength(1),
  edges: type({
    '+': 'reject',
    from: contextId,
    to: contextId,
    kind: "'ordered' | 'conditional' | 'delegated' | 'peer' | 'wake' | 'host-only'",
    trigger: 'string > 0',
    'source?': 'string > 0',
    'path?': sourceFile,
    'session?': "'same' | 'fresh'",
  }).array(),
});
export type ContextGraph = typeof contextGraph.infer;

export type ProjectVariable = PromptDesign['variables'][number];
export type ProjectTool = LocalProjectTool | LinkedProjectTool;
export interface LinkedProjectTool {
  readonly name: string;
  readonly mcp: { readonly serverId: string; readonly toolName: string };
}
export interface LocalProjectTool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Record<string, unknown>;
}
export interface DocumentGroup {
  readonly label: string;
  readonly description?: string;
  readonly documentIds: readonly string[];
}
export interface ProjectDefinitions {
  readonly contextGraph?: ContextGraph;
  readonly documentSources?: Readonly<Record<string, readonly string[]>>;
  readonly format: 'prompt-studio-project@1';
  readonly name: string;
  readonly variables: readonly ProjectVariable[];
  readonly documentGroups?: readonly DocumentGroup[];
  readonly tools: readonly ProjectTool[];
}
const variable = type({
  name: 'string > 0',
  purpose: 'string > 0',
  sample: 'string',
  required: 'boolean',
  lifecycle: "'configuration' | 'runtime' | 'server-only'",
  encoding: "'xml-text' | 'json'",
  presentation: "'placeholder' | 'resolved' | 'redacted'",
  '+': 'reject',
});
const tool = type({
  name: 'string > 0',
  description: 'string > 0',
  inputSchema: { '[string]': 'unknown' },
  '+': 'reject',
});
const linkedTool = type({
  name: 'string > 0',
  mcp: { serverId: 'string > 0', toolName: 'string > 0', '+': 'reject' },
  '+': 'reject',
});
const project = type({
  'contextGraph?': contextGraph,
  'documentSources?': documentSources,
  format: "'prompt-studio-project@1'",
  name: 'string > 0',
  variables: variable.array(),
  'documentGroups?': type({
    '+': 'reject',
    label: 'string > 0',
    'description?': 'string',
    documentIds: documentId.array(),
  }).array(),
  tools: tool.or(linkedTool).array(),
  '+': 'reject',
});

export function emptyProjectDefinitions(name: string): ProjectDefinitions {
  return { format: 'prompt-studio-project@1', name, variables: [], tools: [] };
}
export function validateProjectDefinitions(input: unknown): ProjectDefinitions {
  const parsed = project(input);
  if (parsed instanceof type.errors)
    throw new Error('Invalid project definitions. Check required fields, names, and tool schemas.');
  const labels = new Set<string>();
  const assigned = new Set<string>();
  for (const group of parsed.documentGroups ?? []) {
    const label = group.label.trim();
    if (!label || labels.has(label)) throw new Error('Choose a unique, nonempty label for each document group.');
    labels.add(label);
    for (const id of group.documentIds) {
      if (assigned.has(id)) throw new Error(`Duplicate document ID in groups: ${id}`);
      assigned.add(id);
    }
  }
  for (const [kind, entries] of [
    ['variable', parsed.variables],
    ['tool', parsed.tools],
  ] as const) {
    const names = new Set<string>();
    for (const entry of entries) {
      if (
        !(kind === 'variable'
          ? new RegExp(`^(?:${PROMPT_PLACEHOLDER_RE.source})$`).test(`{{${entry.name}}}`)
          : /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(entry.name))
      )
        throw new Error(`Invalid ${kind} name: ${entry.name}`);
      if (names.has(entry.name)) throw new Error(`Duplicate ${kind}: ${entry.name}`);
      names.add(entry.name);
    }
  }
  for (const entry of parsed.tools) {
    if ('mcp' in entry) {
      if (!entry.mcp.serverId.trim() || !entry.mcp.toolName.trim()) throw new Error('Choose an MCP server and tool.');
      continue;
    }
    if (Array.isArray(entry.inputSchema) || entry.inputSchema === null)
      throw new Error(`Tool ${entry.name} input schema must be a JSON object.`);
  }
  for (const entry of parsed.variables) {
    if ((entry.lifecycle === 'server-only' || entry.presentation === 'redacted') && entry.sample !== '') {
      throw new Error(`Remove the sample value from secret variable ${entry.name} before saving or exporting.`);
    }
  }
  return parsed;
}
