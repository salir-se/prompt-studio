// @module-tag pure
import { parsePromptTree, toGraphModel } from '@prompt-studio/prompts';
import { expect, it } from 'vitest';
import { groupFiles } from './group-files';

function graph(text: string) {
  return toGraphModel(parsePromptTree({ key: 'sample', text, toolNames: [] }));
}

it('preserves the exact source and load relationship of shared files', () => {
  // Given two shared loads, a link loaded by the opposite section and a private load
  const model = graph('# A\n@one @two [third](three) @only-a\n# B\n[two](two) @three [one](one)');
  const before = structuredClone(model);
  // When the graph is collapsed
  const { model: collapsed, groupByMember, groups } = groupFiles(model, new Set());
  // Then only files with the same incoming relationships share a node
  const id = groupByMember.get('file:one')!;
  expect(id).toMatch(/^file-group:/);
  expect(groups.size).toBe(1);
  expect(groups.get(id)?.memberIds).toEqual(['file:one', 'file:two']);
  expect(collapsed.nodes.map((node) => node.id)).toEqual([
    'root:sample',
    'section:a',
    id,
    'file:three',
    'file:only-a',
    'section:b',
  ]);
  expect(collapsed.edges.filter((edge) => edge.target === id).map((edge) => [edge.source, edge.label])).toEqual([
    ['section:a', 'Load before prompt'],
    ['section:b', 'File reference'],
  ]);
  expect(collapsed.edges.every((edge) => !groupByMember.has(edge.target))).toBe(true);
  expect(model).toEqual(before);
  expect(groupFiles({ ...model, edges: [...model.edges].reverse() }, new Set()).groupByMember).toEqual(groupByMember);
});

it('keeps statuses separate, counts individual heading links and opens only the chosen group', () => {
  // Given two ways to reach one resolved file, two missing files and a single ambiguous link
  const model = graph('# Setup\n[A](doc.md#a) [B](./doc.md#b) [C](c) [D](d) [E](e)');
  const resolutions = new Map([
    ['file:doc.md#a', { state: 'Found', path: 'doc.md' }],
    ['file:./doc.md#b', { state: 'Found', path: 'doc.md' }],
    ['file:c', { state: 'Missing' }],
    ['file:d', { state: 'Missing' }],
    ['file:e', { state: 'Ambiguous' }],
  ]);
  // When both groups collapse and the user expands one
  const folded = groupFiles(model, new Set(), resolutions);
  const found = folded.groupByMember.get('file:doc.md#a')!;
  const missing = folded.groupByMember.get('file:c')!;
  const revealed = groupFiles(model, new Set([found]), resolutions);
  // Then the remaining group, original paths and counts are accurate
  expect(folded.groups.get(found)).toMatchObject({ state: 'Found', paths: ['doc.md#a', './doc.md#b'] });
  expect(folded.model.nodes.find((node) => node.id === found)?.label).toBe('1 file · 2 links');
  expect(folded.model.nodes.find((node) => node.id === missing)?.label).toBe('2 files');
  expect([...revealed.groups.keys()]).toEqual([missing]);
  expect(revealed.model.nodes.filter((node) => node.kind === 'file').map((node) => node.id)).toEqual([
    'file:doc.md#a',
    'file:./doc.md#b',
    missing,
    'file:e',
  ]);
  expect(groupFiles(model, undefined, resolutions).model).toBe(model);
});

it('counts unresolved fragments once per file and skips non-leaves and unlinked files', () => {
  // Given multiple headings, a non-leaf and a detached file
  const model = graph('# A\n[one](doc#a) [two](doc#b) [third](extra) [parent](parent) [child](child) [alone](alone)');
  model.edges = model.edges.filter((edge) => edge.target !== 'file:alone');
  model.edges.push({ id: 'nested', kind: 'references', source: 'file:parent', target: 'file:child' });
  // When collapsed, only leaf files with identical non-empty incoming sets combine
  const { model: collapsed, groupByMember } = groupFiles(model, new Set());
  expect([...groupByMember.keys()]).toEqual(['file:doc#a', 'file:doc#b', 'file:extra']);
  expect(collapsed.nodes.find((node) => node.id.startsWith('file-group:'))?.label).toBe('2 files · 3 links');
  expect(collapsed.edges).toContainEqual(model.edges.at(-1));
});
