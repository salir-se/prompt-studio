// @module-tag pure
import { parsePromptTree, toGraphModel } from '@prompt-studio/prompts';
import { expect, it } from 'vitest';
import { radialLayout } from './radial-layout';

const graph = (text: string) => toGraphModel(parsePromptTree({ key: 'example', text }));
it('fans siblings clockwise from the upper left and keeps each branch with its links', () => {
  const model = graph('# A\n@first.md @shared.md\n# B\n@shared.md @last.md');
  const points = radialLayout(model);
  expect(points.get('root:example')).toEqual({ x: 0, y: 0 });
  expect(points.size).toBe(model.nodes.length);
  for (const [id, p] of points)
    if (id !== 'root:example') {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
    }
  expect(points.get('section:a')!.x).toBeGreaterThan(points.get('section:b')!.x);
  expect(points.get('section:a')!.y).toBeLessThan(points.get('section:b')!.y);
  expect(points.get('file:first.md')!.y).toBeLessThan(points.get('file:shared.md')!.y);
  expect(points.get('file:shared.md')!.y).toBeLessThan(points.get('file:last.md')!.y);
  expect(radialLayout(model)).toEqual(points);
});

it('leaves room for collapsed, enlarged and nested cards and dense reference arcs', () => {
  const model = graph(
    '# Main\n## A\n' + Array.from({ length: 45 }, (_, i) => '@ref' + i + '.md').join(' ') + '\n## B\n### Child\n## C',
  );
  const size = { nodeWidths: new Map([['section:main/a', 560]]), nodeHeights: new Map([['section:main/a', 420]]) };
  for (const collapsed of [new Set<string>(), new Set(model.nodes.map((n) => n.id))]) {
    const points = radialLayout(model, collapsed, size);
    const boxes = model.nodes.map((n) => ({
      ...points.get(n.id)!,
      id: n.id,
      width: n.kind === 'section' ? (size.nodeWidths.get(n.id) ?? 360) : 200,
      height: n.kind !== 'section' ? 36 : collapsed.has(n.id) ? 56 : (size.nodeHeights.get(n.id) ?? 220),
    }));
    for (const [i, a] of boxes.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.y).toBeGreaterThanOrEqual(0);
      for (const b of boxes.slice(i + 1)) {
        if (!(
          a.x + a.width + 16 <= b.x ||
          b.x + b.width + 16 <= a.x ||
          a.y + a.height + 16 <= b.y ||
          b.y + b.height + 16 <= a.y
        ))
          throw new Error(a.id + ' too close to ' + b.id);
      }
    }
  }
});

it('handles empty graphs, missing parents and cycles', () => {
  expect(radialLayout({ nodes: [], edges: [] }).size).toBe(0);
  const model = graph('# A\n# B\n# C');
  const nodes = model.nodes.map((node, i) =>
    i ? { ...node, parentId: ['', 'section:b', 'section:a', 'missing'][i] } : node,
  );
  expect(radialLayout({ ...model, nodes }).size).toBe(nodes.length);
});

it('spreads a single section’s links across the fan in document order', () => {
  const points = radialLayout(graph('# A\n@first.md @middle.md @last.md'));
  const first = points.get('file:first.md')!;
  const middle = points.get('file:middle.md')!;
  const last = points.get('file:last.md')!;
  expect(first.y).toBeLessThan(middle.y * 0.65);
  expect(last.x).toBeLessThan(middle.x * 0.65);
});
