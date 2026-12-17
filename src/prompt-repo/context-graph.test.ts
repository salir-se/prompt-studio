// @module-tag pure
import { expect, it } from 'vitest';
import { canEditSequence, contextFiles, contextMap, loadingSequences, replaceSequence } from './context-graph';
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

it('offers project Markdown once and rejects private, non-Markdown and escaping file references', () => {
  const invalid = [
    '.git/notes.md',
    'a/.prompt-studio/internal.md',
    '.PROMPT-STUDIO/test.md',
    '../outside.md',
    '/path.md',
    'C:/path.md',
    'sample.txt',
  ];
  const files = contextFiles(documents, [...invalid, 'prompts/a.md', 'docs/guide.MD']);
  expect(files).toEqual([...documents, { id: 'file:docs/guide.MD', path: 'docs/guide.MD' }]);
  const project = (id: string) =>
    validateProjectDefinitions({ ...emptyProjectDefinitions('Test'), contextGraph: { entryPoints: [id], edges: [] } });
  for (const path of invalid) expect(() => project('file:' + path)).toThrow();
  expect(project('file:docs/guide.MD').contextGraph?.entryPoints).toEqual(['file:docs/guide.MD']);
});

it('can create, reorder and shorten a chain while keeping independent relationships', () => {
  const branch = { ...first, kind: 'conditional' as const, to: 'c', source: 'Rules' };
  const initial = { entryPoints: ['a', 'extra'], edges: [branch] };
  const added = replaceSequence(initial, ['a'], ['a', 'b', 'file:docs/info.md']);
  const [steps] = loadingSequences(added);
  expect(canEditSequence(added, steps)).toBe(true);
  const moved = replaceSequence(added, steps, ['b', 'a', 'file:docs/info.md']);
  expect(loadingSequences(moved)).toEqual([['b', 'a', 'file:docs/info.md'], ['extra']]);
  expect(moved.edges).toContainEqual(branch);
  expect(
    contextMap(moved, contextFiles([...documents, { id: 'extra', path: 'prompts/extra.md' }], ['docs/info.md'])).issues,
  ).toEqual([]);
  expect(replaceSequence(moved, loadingSequences(moved)[0], ['a'])).toEqual(initial);
  expect(replaceSequence(initial, ['extra'], []).entryPoints).toEqual(['a']);
});

it('retains return paths and protects authored order, forks and converging branches', () => {
  const wake = { ...first, from: 'c', to: 'a', kind: 'wake' as const };
  const ordered = { ...first, trigger: 'Load next' };
  expect(loadingSequences({ entryPoints: ['a'], edges: [{ ...first, kind: 'delegated', to: 'c' }, wake] })).toEqual([
    ['a'],
    ['c'],
  ]);
  for (const edges of [[first], [ordered, { ...ordered, to: 'c' }], [ordered, { ...ordered, from: 'c' }]]) {
    const complex = { entryPoints: ['a'], edges };
    expect(canEditSequence(complex, loadingSequences(complex)[0])).toBe(false);
  }
});
