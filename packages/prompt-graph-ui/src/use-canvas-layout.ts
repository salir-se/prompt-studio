import type { PromptGraphModel } from '@prompt-studio/prompts';
import { useMemo, useState } from 'react';
import type { GraphLayout, GraphSession } from './use-graph-session';
import type { LayoutPosition } from './layout';

/** View state only: arranging nodes never changes the prompt model or source. */
export function useCanvasLayout(
  model: PromptGraphModel,
  defaults: ReadonlyMap<string, LayoutPosition>,
  initial?: GraphSession,
  mode: GraphLayout = 'columns',
) {
  const graph = model.nodes
    .filter((node) => node.kind === 'root')
    .map((node) => node.id)
    .join('\0');
  const ids = model.nodes.map((node) => node.id).join('\0');
  const [view, setView] = useState(() => ({
    graph,
    ids,
    columns: new Map(initial?.positions),
    radial: new Map(initial?.radial?.positions),
    selected: new Set<string>(),
  }));
  if (view.graph !== graph || view.ids !== ids) {
    const alive = new Set(model.nodes.map((node) => node.id));
    const remaining = (positions: Map<string, LayoutPosition>) =>
      new Map([...positions].filter(([id]) => view.graph === graph && alive.has(id)));
    setView({
      graph,
      ids,
      columns: remaining(view.columns),
      radial: remaining(view.radial),
      selected: new Set([...view.selected].filter((id) => view.graph === graph && alive.has(id))),
    });
  }
  const manual = view[mode];
  const positions = useMemo(() => new Map([...defaults, ...manual]), [defaults, manual]);
  return {
    positions,
    columns: view.columns,
    radial: view.radial,
    selected: view.selected,
    moved: manual.size > 0,
    move(id: string, position: LayoutPosition) {
      setView((current) => ({ ...current, [mode]: new Map(current[mode]).set(id, position) }));
    },
    select(id: string, selected: boolean) {
      setView((current) => {
        const next = new Set(current.selected);
        if (selected) next.add(id);
        else next.delete(id);
        return { ...current, selected: next };
      });
    },
    arrange() {
      setView((current) => ({ ...current, [mode]: new Map() }));
    },
  };
}
