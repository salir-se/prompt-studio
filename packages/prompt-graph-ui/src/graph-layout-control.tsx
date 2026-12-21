import { Popover } from '@prompt-studio/ui/popover';
import type { RefObject } from 'react';
import { ArrangeIcon } from './flow-adapter';
import type { GraphLayout } from './use-graph-session';

function LayoutIcon({ mode }: { mode: GraphLayout }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      {mode === 'radial' ? (
        <>
          <path d="M4 5L15 5M4 5L13 13M4 5L4 16" />
          <circle cx="4" cy="5" r="2" fill="currentColor" />
          <circle cx="16" cy="5" r="2" />
          <circle cx="13" cy="13" r="2" />
          <circle cx="4" cy="16" r="2" />
        </>
      ) : (
        <>
          <rect x="2" y="3" width="6" height="14" rx="1" />
          <rect x="12" y="3" width="6" height="5" rx="1" />
          <rect x="12" y="12" width="6" height="5" rx="1" />
        </>
      )}
    </svg>
  );
}

interface GraphLayoutControlProps {
  triggerRef: RefObject<HTMLButtonElement | null>;
  mode: GraphLayout;
  moved: boolean;
  onChange: (mode: GraphLayout) => void;
  onArrange: () => void;
}

const layouts = { columns: 'Columns', radial: 'Radial' };

export function GraphLayoutControl({ triggerRef, mode, moved, onChange, onArrange }: GraphLayoutControlProps) {
  return (
    <Popover.Root>
      <Popover.Trigger
        ref={triggerRef}
        openOnHover
        delay={120}
        closeDelay={180}
        className="react-flow__controls-button"
        aria-label="Graph layout"
        aria-description={layouts[mode]}
      >
        <ArrangeIcon />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="right" sideOffset={6} collisionPadding={6} className="z-50">
          <Popover.Popup
            aria-label="Graph layout"
            initialFocus={(type) => type === 'keyboard'}
            className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-card p-1 text-xs font-medium text-card-foreground shadow-md motion-safe:transition motion-safe:duration-100 data-[starting-style]:-translate-x-1 data-[starting-style]:opacity-0"
          >
            {(['columns', 'radial'] as const).map((value) => (
              <Popover.Close
                key={value}
                aria-pressed={mode === value}
                onClick={(event) => {
                  onChange(value);
                  // Switching layouts remounts the toolbar before the popover can restore keyboard focus.
                  if (mode !== value && event.detail === 0)
                    requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
                }}
                className="flex min-h-8 cursor-pointer items-center gap-1 rounded-md px-2 hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground max-md:min-h-11 max-sm:px-1.5"
              >
                <LayoutIcon mode={value} />
                {layouts[value]}
              </Popover.Close>
            ))}
            <span className="h-5 w-px bg-border" />
            <Popover.Close
              aria-label="Auto arrange graph"
              title="Auto arrange graph"
              disabled={!moved}
              onClick={onArrange}
              className="flex min-h-8 cursor-pointer items-center rounded-md px-2 enabled:hover:bg-muted disabled:cursor-default disabled:text-muted-foreground disabled:opacity-60 max-md:min-h-11 max-sm:px-1.5"
            >
              Auto arrange
            </Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
