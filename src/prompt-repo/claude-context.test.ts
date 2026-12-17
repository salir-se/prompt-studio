// @module-tag pure
import { expect, it, vi } from 'vitest';
import { claudeCandidates, suggestClaudeGraph } from './claude-context';
import { contextFiles, loadingSequences } from './context-graph';
import { type ContextGraph, emptyProjectDefinitions, validateProjectDefinitions } from './project-definitions';

const empty: ContextGraph = { entryPoints: [], edges: [] };
const candidates = (...paths: string[]) => claudeCandidates(contextFiles([], paths), new Set());

it('prefers project instructions and only falls back to AGENTS when no Claude instructions exist', () => {
  expect(candidates('AGENTS.md', '.claude/AGENTS.md', 'docs/help.md', 'README.md').map((f) => f.path)).toEqual([
    'AGENTS.md',
    '.claude/AGENTS.md',
  ]);
  for (const root of ['.claude/CLAUDE.md', 'CLAUDE.md', 'CLAUDE.local.md']) {
    expect(candidates('AGENTS.md', root).map((f) => f.path)).toEqual([root]);
  }
});

it('separates startup rules, matching rules, on-demand instructions and fresh agents', async () => {
  const read = vi.fn(async (path: string) =>
    path.endsWith('base.md') ? 'Always' : '---\r\npaths:\r\n  - "src/**/*.ts"\r\n---\r\nScope',
  );
  const files = candidates(
    'CLAUDE.md',
    '.claude/rules/base.md',
    '.claude/rules/deep/client.md',
    'api/CLAUDE.md',
    '.claude/skills/check/SKILL.md',
    '.claude/skills/check/references/guide.md',
    '.claude/agents/editor.md',
    '.claude/commands/deploy.md',
    '.claude/output-styles/brief.md',
    '.claude/settings.json',
    '.claude/hooks/process.sh',
  );
  const graph = await suggestClaudeGraph(empty, [], files, read);
  expect(read).toHaveBeenCalledTimes(2);
  expect(loadingSequences(graph)).toEqual([['file:CLAUDE.md', 'file:.claude/rules/base.md']]);
  expect(graph.edges).toHaveLength(7);
  expect(graph.edges).toContainEqual(
    expect.objectContaining({ kind: 'conditional', trigger: 'When a file matches src/**/*.ts' }),
  );
  expect(graph.edges).toContainEqual(
    expect.objectContaining({ kind: 'delegated', to: 'file:.claude/agents/editor.md' }),
  );
  expect(validateProjectDefinitions({ ...emptyProjectDefinitions('Test'), contextGraph: graph }).contextGraph).toEqual(
    graph,
  );
  expect(empty).toEqual({ entryPoints: [], edges: [] });
});

it('extends a selected chain once and leaves existing relationships untouched', async () => {
  const graph: ContextGraph = {
    entryPoints: ['story'],
    edges: [{ from: 'story', to: 'review', kind: 'peer', trigger: 'Manual' }],
  };
  const files = contextFiles([], ['CLAUDE.md', '.claude/skills/plan/SKILL.md']);
  const available = claudeCandidates(files, new Set(['file:CLAUDE.md']));
  const next = await suggestClaudeGraph(graph, ['story'], available, vi.fn());
  expect(next.edges[0]).toEqual(graph.edges[0]);
  expect(next.edges[1]).toMatchObject({ from: 'story', kind: 'conditional' });
  expect(graph.edges).toHaveLength(1);
  await expect(suggestClaudeGraph(empty, [], available, vi.fn())).rejects.toThrow('first step');
});

it('fails without saving a partial plan when a rule is unreadable or has invalid paths', async () => {
  const files = candidates('CLAUDE.md', '.claude/rules/check.md');
  for (const text of ['---\npaths: [', '---\npaths: false\n---', '---\npaths: [broken\n---']) {
    await expect(suggestClaudeGraph(empty, [], files, async () => text)).rejects.toThrow('check.md');
  }
  await expect(
    suggestClaudeGraph(empty, [], files, async () => {
      throw new Error('stale');
    }),
  ).rejects.toThrow('stale');
});
