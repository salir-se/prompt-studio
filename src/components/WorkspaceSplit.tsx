import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@prompt-studio/ui/resizable';
import { type ReactNode, useRef, useState } from 'react';
import type { PanelName } from '../hooks/use-panel-state';

// Keep a separate preferred width for each task. The evaluations dock has its own height controls.
const sizes = {
  explorer: ['Explorer', 248, 224],
  graph: ['Graph details', 420, 320],
  design: ['Design', 680, 460],
  'final-prompt': ['Final prompt', 560, 380],
  tools: ['Tools', 640, 420],
  variables: ['Variables', 640, 420],
  verify: ['Verify', 1200, 900],
  history: ['History', 480, 360],
  help: ['Help', 520, 360],
  prompts: ['Project', 512, 420],
  run: ['Run', 1200, 900],
} satisfies Record<Exclude<PanelName, 'evaluate'> | 'explorer' | 'graph', [string, number, number]>;

export function WorkspaceSplit({
  name,
  panel,
  children,
  modal = false,
}: {
  name: keyof typeof sizes;
  panel?: ReactNode;
  children?: ReactNode;
  modal?: boolean;
}) {
  const [label, initial, minimum] = sizes[name];
  const storageKey = 'prompt-studio:panel-width:' + name;
  const [preferred] = useState(() => {
    try {
      const px = Number(localStorage.getItem(storageKey));
      if (Number.isFinite(px) && px >= minimum) return px;
    } catch {
      /* Storage is optional. */
    }
    return initial;
  });
  const sideId = `studio-${name}-side`;
  const handleRef = useRef<HTMLDivElement>(null);
  const left = name === 'explorer';
  const drawer = !left && name !== 'graph';
  const handle = panel && !modal && (
    <ResizableHandle elementRef={handleRef} withHandle aria-label={`Resize ${label}`} className="pointer-events-auto" />
  );
  const side = panel && (
    <ResizablePanel
      id={sideId}
      defaultSize={preferred}
      minSize={modal ? '100%' : minimum}
      maxSize={modal ? '100%' : left ? '40%' : undefined}
      groupResizeBehavior="preserve-pixel-size"
      className="pointer-events-auto"
      style={{ overflow: 'hidden' }}
    >
      {panel}
    </ResizablePanel>
  );
  return (
    <ResizablePanelGroup
      orientation="horizontal"
      disabled={modal}
      className={drawer ? 'pointer-events-none fixed inset-0 z-40' : 'relative min-h-0 min-w-0'}
      onLayoutChanged={(layout, { isUserInteraction }) => {
        const separator = handleRef.current;
        if (!isUserInteraction || !separator?.parentElement) return;
        // Keyboard changes can fire before the panel DOM reflects the new layout.
        // Keep fractional pixels in nested groups until the browser lays them out.
        const available =
          separator.parentElement.getBoundingClientRect().width - separator.getBoundingClientRect().width;
        const width = (available * layout[sideId]) / 100;
        try {
          localStorage.setItem(storageKey, String(width));
        } catch {
          /* Resizing also works with browser storage disabled. */
        }
      }}
    >
      {left && side}
      {left && handle}
      <ResizablePanel
        id={`studio-${name}-main`}
        minSize={modal || !panel ? 0 : drawer ? 48 : left ? 440 : '25%'}
        style={{ overflow: 'hidden' }}
      >
        {children}
      </ResizablePanel>
      {!left && handle}
      {!left && side}
    </ResizablePanelGroup>
  );
}
