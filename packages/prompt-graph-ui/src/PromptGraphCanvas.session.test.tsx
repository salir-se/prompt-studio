// @module-tag dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PromptGraphCanvas } from './PromptGraphCanvas';
import { SMALL_MODEL, StubResizeObserver } from './PromptGraphCanvas.test.fixtures';
import { readSession, writeSession } from './session-store';
import type { GraphSession } from './use-graph-session';

vi.mock('./session-store', () => ({ readSession: vi.fn(), writeSession: vi.fn() }));

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', StubResizeObserver);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1200);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

it('restores the viewport, resized, moved and collapsed nodes while dropping removed sections', async () => {
  const section = 'section:mission';
  const position = { x: 123, y: 45 };
  const saved: GraphSession = {
    collapsed: new Map([[section, true]]),
    resized: new Map([[section, { width: 612, height: 324 }]]),
    positions: new Map([
      [section, position],
      ['removed', position],
    ]),
    viewport: { x: 40, y: 12, zoom: 0.7 },
  };
  vi.mocked(readSession).mockResolvedValue(saved);
  const { container } = render(<PromptGraphCanvas model={SMALL_MODEL} graphSessionKey="tab/project/doc" />);
  const expand = await screen.findByRole('button', { name: 'Expand section' });
  expect(readSession).toHaveBeenCalledWith('graph:tab/project/doc');
  const node = container.querySelector<HTMLElement>('.react-flow__node-section')!;
  expect(node.style.transform).toContain('123px,45px');
  expect(node.style.width).toBe('612px');
  expect(container.querySelector<HTMLElement>('.react-flow__viewport')!.style.transform).toContain('scale(0.7)');
  fireEvent.click(expand);
  expect(node.style.height).toBe('324px');
  expect(writeSession).toHaveBeenLastCalledWith('graph:tab/project/doc', {
    ...saved,
    positions: new Map([[section, position]]),
    collapsed: new Map([[section, false]]),
  });
  fireEvent.click(screen.getByRole('button', { name: 'Auto arrange graph' }));
  expect(writeSession).toHaveBeenLastCalledWith(
    'graph:tab/project/doc',
    expect.objectContaining({ positions: new Map() }),
  );
});

it('does not share state across quick switches or persist an unkeyed canvas', async () => {
  let complete!: (session: Partial<GraphSession>) => void;
  vi.mocked(readSession)
    .mockReturnValueOnce(
      new Promise((resolve) => {
        complete = resolve;
      }),
    )
    .mockResolvedValue(undefined);
  const { rerender } = render(<PromptGraphCanvas model={SMALL_MODEL} graphSessionKey="first" />);
  expect(writeSession).not.toHaveBeenCalled();
  rerender(<PromptGraphCanvas model={SMALL_MODEL} graphSessionKey="second" />);
  await screen.findByRole('button', { name: 'Collapse section' });
  complete({ collapsed: new Map([['section:mission', true]]) });
  expect(await screen.findByRole('button', { name: 'Collapse section' })).toBeVisible();
  expect(writeSession).not.toHaveBeenCalledWith('graph:first', expect.anything());
  vi.mocked(writeSession).mockClear();
  rerender(<PromptGraphCanvas model={SMALL_MODEL} />);
  fireEvent.click(screen.getByRole('button', { name: 'Collapse section' }));
  expect(writeSession).not.toHaveBeenCalled();
});

it('keeps moved tools and variables intact when expanding the group with the keyboard', async () => {
  const model = structuredClone(SMALL_MODEL);
  model.nodes.push({ id: 'tool:refund', kind: 'tool', label: 'refund', data: { kind: 'tool', name: 'refund' } });
  model.edges.push({
    id: 'refund-edge',
    source: 'section:mission',
    target: 'tool:refund',
    kind: 'declares',
    label: 'refund',
  });
  const positions = new Map([['tool:refund', { x: 1200, y: 450 }]]);
  vi.mocked(readSession).mockResolvedValue({ positions, collapsed: new Map(), resized: new Map() });
  const onInspectTool = vi.fn();
  const onSelectNode = vi.fn();
  const { container } = render(
    <PromptGraphCanvas
      model={model}
      graphSessionKey="two-tools"
      onInspectTool={onInspectTool}
      onSelectNode={onSelectNode}
    />,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Collapse all sections' }));
  expect(container.querySelector('[data-id="variable:company_name"]')).toBeTruthy();
  expect(container.querySelector('[data-id="tool:refund"]')).toBeNull();
  expect(writeSession).toHaveBeenLastCalledWith(
    'graph:two-tools',
    expect.objectContaining({ toolsGrouped: true, positions }),
  );
  fireEvent.keyDown(screen.getByRole('button', { name: 'Tools (2) · Expand' }), { key: 'Enter' });
  expect(onInspectTool).not.toHaveBeenCalled();
  expect(onSelectNode).not.toHaveBeenCalled();
  expect(container.querySelector<HTMLElement>('[data-id="tool:refund"]')?.style.transform).toContain('1200px,450px');
  expect(screen.getByRole('button', { name: 'Expand section' })).toBeVisible();
});
