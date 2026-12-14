import type { PromptGraphModel } from '@prompt-studio/prompts';
import type { Viewport } from '@xyflow/react';
import { useEffect, useMemo, useState } from 'react';
import type { LayoutPosition } from './layout';
import { readSession } from './session-store';

export interface GraphSession {
  viewport?: Viewport;
  toolsGrouped?: boolean;
  positions: Map<string, LayoutPosition>;
  resized: Map<string, { width: number; height: number }>;
  collapsed: Map<string, boolean>;
}

const empty: GraphSession = { positions: new Map(), resized: new Map(), collapsed: new Map() };

// The agent may have added or removed sections since the last render. Restore only manual
// overrides for surviving nodes, leaving automatic layout to place everything else.
function restore(session: GraphSession | undefined, model: PromptGraphModel): GraphSession {
  if (!session) return empty;
  const ids = new Set(model.nodes.map((node) => node.id));
  const live = <T>(entries: Map<string, T>, valid: (value: T) => boolean) =>
    new Map(entries instanceof Map ? [...entries].filter(([id, value]) => ids.has(id) && valid(value)) : []);
  const point = (p: LayoutPosition) => Number.isFinite(p?.x) && Number.isFinite(p?.y);
  const viewport = session.viewport;
  return {
    toolsGrouped: session.toolsGrouped === true,
    positions: live(session.positions, point),
    resized: live(
      session.resized,
      (size) => Number.isFinite(size?.width) && Number.isFinite(size?.height) && size.width > 0 && size.height > 0,
    ),
    collapsed: live(session.collapsed, (collapsed) => collapsed === true),
    viewport: viewport && point(viewport) && Number.isFinite(viewport.zoom) && viewport.zoom > 0 ? viewport : undefined,
  };
}

/** Resolve before mounting React Flow so its initial fit never replaces the saved viewport. */
export function useGraphSession(key: string | undefined, model: PromptGraphModel) {
  const [loaded, setLoaded] = useState<{ key: string; value?: GraphSession }>();
  useEffect(() => {
    setLoaded(undefined);
    if (!key) return;
    let active = true;
    void readSession<GraphSession>(key).then((value) => {
      if (active) setLoaded({ key, value });
    });
    return () => {
      active = false;
    };
  }, [key]);
  return useMemo(
    () => (!key ? empty : loaded?.key === key ? restore(loaded.value, model) : undefined),
    [key, loaded, model],
  );
}
