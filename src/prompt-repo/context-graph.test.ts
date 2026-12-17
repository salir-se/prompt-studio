// @module-tag pure
import { expect, it } from 'vitest';
import { contextMap } from './context-graph';
import { emptyProjectDefinitions, validateProjectDefinitions, type ContextGraph } from './project-definitions';

const documents = ['a', 'b', 'c'].map((id) => ({ id, path: 'prompts/' + id + '.md' }));
const first = { from: 'a', to: 'b', kind: 'ordered' as const, trigger: 'Start' };
const graph: ContextGraph = { entryPoints: ['a', 'c'], edges: [first, { ...first, from: 'b', to: 'c' }] };

it('only treats cycles of explicit order constraints as impossible', () => {
  for (const kind of ['ordered', 'wake', 'peer', 'conditional', 'delegated', 'host-only'] as const) {
    const definition = { ...graph, edges: [...graph.edges, { from: 'c', to: 'a', kind, trigger: 'Return' }] };
    const project = validateProjectDefinitions({ ...emptyProjectDefinitions('Test'), contextGraph: definition });
    const result = contextMap(project.contextGraph!, documents);
    expect(result.issues).toHaveLength(kind === 'ordered' ? 1 : 0);
    expect([...result.entries]).toEqual(['a', 'c']);
  }
});
it('flags missing entries, dangling links and stale targets without breaking navigation', () => {
  const result = contextMap(
    {
      entryPoints: ['missing'],
      edges: [
        { ...first, path: 'prompts/old.md' },
        { ...first, to: 'unknown' },
      ],
    },
    documents,
  );
  expect(result.issues).toHaveLength(3);
  expect(result.issues.join(' ')).toMatch(/old.md.*missing.*unknown/);
  expect(result.paths.get('b')).toBe('prompts/b.md');
});
it('rejects invalid entries, unexpected fields and paths outside the project', () => {
  for (const contextGraph of [
    { ...graph, entryPoints: [] },
    { ...graph, edges: [{ ...first, path: '../b.md' }] },
    { ...graph, command: 'test' },
  ]) {
    expect(() => validateProjectDefinitions({ ...emptyProjectDefinitions('Test'), contextGraph })).toThrow();
  }
});
