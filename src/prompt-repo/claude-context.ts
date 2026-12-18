import { parseDocument } from 'yaml';
import { replaceSequence } from './context-graph';
import type { ContextGraph } from './project-definitions';

type File = { id: string; path: string };
type Suggestion = File & { kind: 'startup' | 'rule' | 'conditional' | 'delegated'; trigger: string };
const instructions = ['CLAUDE.md', '.claude/CLAUDE.md', 'CLAUDE.local.md'];
const shared = ['AGENTS.md', '.claude/AGENTS.md'];

// Project-root defaults only. Do not follow imports, consult user settings or infer hook execution.
export function claudeCandidates(files: File[], used: Set<string>) {
  const starts = files.some(({ path }) => instructions.includes(path)) ? instructions : shared;
  const suggestions: Suggestion[] = [];
  for (const { id, path } of files) {
    if (used.has(id)) continue;
    function suggest(kind: Suggestion['kind'], trigger = '') {
      suggestions.push({ id, path, kind, trigger });
    }
    if (starts.includes(path)) suggest('startup');
    else if (/^\.claude\/rules\/.+\.md$/.test(path)) suggest('rule');
    else if (/^\.claude\/agents\/.+\.md$/.test(path)) suggest('delegated', 'When delegated to this agent');
    else if (/^\.claude\/skills\/[^/]+\/SKILL\.md$/.test(path))
      suggest('conditional', 'Load the skill body when invoked');
    else if (/^\.claude\/commands\/.+\.md$/.test(path)) suggest('conditional', 'When the command is invoked');
    else if (/^\.claude\/output-styles\/.+\.md$/.test(path))
      suggest('conditional', 'When this output style is selected');
    else if (/\/(?:CLAUDE|CLAUDE\.local)\.md$/.test(path)) suggest('conditional', 'When working in this directory');
  }
  return suggestions.sort((left, right) => {
    if (left.kind !== 'startup' || right.kind !== 'startup')
      return Number(right.kind === 'startup') - Number(left.kind === 'startup');
    return starts.indexOf(left.path) - starts.indexOf(right.path);
  });
}

export function rulePatterns(text: string, path: string): string[] {
  const source = text.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
  if (!source.startsWith('---\n')) return [];
  const matter = source.match(/^---\n([\s\S]*?)^---[ \t]*$/m);
  const doc = matter && parseDocument(matter[1]);
  if (doc && !doc.errors.length) {
    const value = doc.toJS({ maxAliasCount: 0 })?.paths;
    if (value === undefined) return [];
    const patterns = Array.isArray(value) ? value : [value];
    if (patterns.length && patterns.every((item) => typeof item === 'string' && item.trim())) return patterns;
  }
  throw new Error('Review the rule frontmatter in ' + path + ' before suggesting a sequence.');
}

export const claudeSource = 'Claude Code suggestion';

export async function suggestClaudeGraph(
  graph: ContextGraph,
  steps: string[],
  candidates: Suggestion[],
  readRule: (path: string) => Promise<string>,
) {
  const startup = [...steps];
  const branches: Suggestion[] = [];
  for (const file of candidates) {
    if (file.kind === 'startup') startup.push(file.id);
    else if (file.kind !== 'rule') branches.push(file);
  }
  for (const file of candidates) {
    if (file.kind !== 'rule') continue;
    const patterns = rulePatterns(await readRule(file.path), file.path);
    if (!patterns.length) startup.push(file.id);
    else branches.push({ ...file, kind: 'conditional', trigger: 'When a file matches ' + patterns.join(', ') });
  }
  const from = startup.at(-1);
  if (!from) throw new Error('Choose a first step, then add Claude Code suggestions to that sequence.');
  const result = replaceSequence(graph, steps, startup);
  for (const branch of branches) {
    result.edges.push({
      from,
      to: branch.id,
      kind: branch.kind === 'delegated' ? 'delegated' : 'conditional',
      trigger: branch.trigger,
      source: claudeSource,
    });
  }
  return result;
}
