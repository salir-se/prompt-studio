import { useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent } from 'react';

type Size = { width: number; height: number };
type Point = { x: number; y: number };
type View = Point & { zoom: number };

interface Props extends Size {
  left?: number;
  top?: number;
  children: ReactNode;
  focusRect?: Point & Size;
  expanded: boolean;
  onExpand: () => void;
}

const MARGIN = 16;
const CONTROLS = 40;
const STEP = 1.25;

function fit(frame: Size, graph: Size & { left: number; top: number }, minimum = 0): View {
  const zoom = Math.max(
    minimum,
    Math.min(
      1,
      Math.max(1, frame.width - 2 * MARGIN) / Math.max(1, graph.width),
      Math.max(1, frame.height - 2 * MARGIN - CONTROLS) / Math.max(1, graph.height),
    ),
  );
  return {
    zoom,
    x: Math.max(MARGIN, (frame.width - graph.width * zoom) / 2) - graph.left * zoom,
    y: Math.max(MARGIN, (frame.height - CONTROLS - graph.height * zoom) / 2) - graph.top * zoom,
  };
}

// Preserve the logical point under the cursor (or the viewport center) during zoom.
function zoomAt(view: View, target: number, anchor: Point): View {
  const zoom = Math.max(Math.min(view.zoom, 0.1), Math.min(2, target));
  return {
    zoom,
    x: anchor.x + (view.x - anchor.x) * (zoom / view.zoom),
    y: anchor.y + (view.y - anchor.y) * (zoom / view.zoom),
  };
}

function reveal(view: View, frame: Size, target: Point & Size): View {
  function offset(start: number, length: number, available: number) {
    if (start < MARGIN || length > available - 2 * MARGIN) return MARGIN - start;
    return Math.min(0, available - MARGIN - start - length);
  }
  const dx = offset(target.x, target.width, frame.width);
  const dy = offset(target.y, target.height, frame.height - CONTROLS);
  return dx || dy ? { ...view, x: view.x + dx, y: view.y + dy } : view;
}

const button = 'grid size-8 min-h-0! place-items-center rounded-md hover:bg-muted disabled:opacity-40';
const tools = 'pointer-events-auto rounded-lg border border-border bg-card p-0.5 shadow-sm';

function icon(path: string) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

export function SchemaViewport({ left = 0, top = 0, width, height, children, focusRect, expanded, onExpand }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; origin: Point } | null>(null);
  const [frame, setFrame] = useState<Size>({ width: 0, height: 0 });
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 });

  useLayoutEffect(() => {
    const element = container.current!;
    function measure() {
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      setFrame((old) => (old.width === width && old.height === height ? old : { width, height }));
    }
    function wheel(event: WheelEvent) {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const bounds = element.getBoundingClientRect();
      const anchor = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      const factor = Math.exp(-event.deltaY * 0.002);
      setView((old) => zoomAt(old, old.zoom * factor, anchor));
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener('wheel', wheel);
    };
  }, []);

  // Refit once per frame resize so field edits can resize the graph without losing the camera.
  const fittedFrame = useRef(frame);
  useLayoutEffect(() => {
    if (frame === fittedFrame.current) return;
    fittedFrame.current = frame;
    setView(fit(frame, { left, top, width, height }, 0.75));
  }, [frame, left, top, width, height]);

  // A fresh object with the same coordinates must not undo a manual pan.
  const { x, y, width: targetWidth, height: targetHeight } = focusRect ?? { x: 0, y: 0, width: 0, height: 0 };
  useLayoutEffect(() => {
    if (!targetWidth || !frame.width) return;
    setView((old) =>
      reveal(old, frame, {
        x: old.x + old.zoom * x,
        y: old.y + old.zoom * y,
        width: old.zoom * targetWidth,
        height: old.zoom * targetHeight,
      }),
    );
  }, [frame, x, y, targetWidth, targetHeight]);

  function endDrag(event: PointerEvent) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }
  function zoom(target: number) {
    setView(zoomAt(view, target, { x: frame.width / 2, y: (frame.height - CONTROLS) / 2 }));
  }
  function fitAll() {
    setView(fit(frame, { left, top, width, height }));
  }
  const expand = expanded ? 'Restore canvas' : 'Expand canvas';
  const percentage = view.zoom < 0.01 ? '<1%' : Math.round(100 * view.zoom) + '%';
  const spacing = Math.max(8, 18 * view.zoom);

  return (
    <div
      ref={container}
      role="group"
      aria-label="Schema viewport"
      aria-description="Drag the background or use arrow keys to pan. Use plus and minus to zoom, Home to fit."
      tabIndex={0}
      className={
        'relative isolate min-h-0 w-full touch-none cursor-grab select-none overflow-clip bg-muted/30 outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing ' +
        (expanded ? 'h-full' : 'h-80')
      }
      style={{
        backgroundImage:
          'radial-gradient(circle, color-mix(in oklch, var(--foreground) 15%, transparent) 0.85px, transparent 1px)',
        backgroundSize: spacing + 'px ' + spacing + 'px',
        backgroundPosition: view.x + 'px ' + view.y + 'px',
      }}
      onPointerDown={(event) => {
        if (
          event.button !== 0 ||
          drag.current ||
          (event.target as Element).closest('button,[data-canvas-card],[data-canvas-action]')
        )
          return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        drag.current = { id: event.pointerId, origin: { x: event.clientX - view.x, y: event.clientY - view.y } };
      }}
      onPointerMove={(event) => {
        if (!drag.current || drag.current.id !== event.pointerId) return;
        const { origin } = drag.current;
        setView({ ...view, x: event.clientX - origin.x, y: event.clientY - origin.y });
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || event.ctrlKey || event.metaKey || event.altKey) return;
        switch (event.key) {
          case 'ArrowUp':
            setView({ ...view, y: view.y + 40 });
            break;
          case 'ArrowDown':
            setView({ ...view, y: view.y - 40 });
            break;
          case 'ArrowLeft':
            setView({ ...view, x: view.x + 40 });
            break;
          case 'ArrowRight':
            setView({ ...view, x: view.x - 40 });
            break;
          case '+':
          case '=':
            zoom(view.zoom * STEP);
            break;
          case '-':
            zoom(view.zoom / STEP);
            break;
          case 'Home':
            fitAll();
            break;
          default:
            return;
        }
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
        onFocus={({ target }) => {
          if (!target.matches(':focus-visible')) return;
          const rect = target.getBoundingClientRect();
          const bounds = container.current!.getBoundingClientRect();
          setView((old) =>
            reveal(old, frame, {
              x: rect.left - bounds.left,
              y: rect.top - bounds.top,
              width: rect.width,
              height: rect.height,
            }),
          );
        }}
      >
        {children}
      </div>
      <div
        data-canvas-action
        className="pointer-events-none absolute inset-x-2 bottom-2 flex cursor-default items-center justify-between"
      >
        <div className={tools + ' flex items-center'}>
          <button
            type="button"
            className={button}
            aria-label="Zoom out"
            title="Zoom out"
            disabled={view.zoom <= 0.1}
            onClick={() => zoom(view.zoom / STEP)}
          >
            {icon('M5 12h14')}
          </button>
          <button
            type="button"
            className={button + ' w-12 text-[11px] font-medium tabular-nums'}
            aria-label="Reset zoom"
            aria-description={percentage + ' zoom'}
            title="Reset zoom"
            onClick={() => zoom(1)}
          >
            {percentage}
          </button>
          <button
            type="button"
            className={button}
            aria-label="Zoom in"
            title="Zoom in"
            disabled={view.zoom >= 2}
            onClick={() => zoom(view.zoom * STEP)}
          >
            {icon('M5 12h14M12 5v14')}
          </button>
          <span className="mx-0.5 h-4 border-l border-border" />
          <button type="button" className={button} aria-label="Fit schema" title="Fit schema" onClick={fitAll}>
            {icon('M8 3H4v4M16 3h4v4M4 17v4h4M20 17v4h-4M7 9h10v6H7z')}
          </button>
        </div>
        <div className={tools}>
          <button type="button" className={button} aria-label={expand} title={expand} onClick={onExpand}>
            {icon(expanded ? 'M14 4v6h6M14 10l7-7M10 20v-6H4M10 14l-7 7' : 'M14 3h7v7M21 3l-7 7M10 21H3v-7M3 21l7-7')}
          </button>
        </div>
      </div>
    </div>
  );
}
