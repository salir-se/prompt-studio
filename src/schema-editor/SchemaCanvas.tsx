import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SchemaDiagram } from './SchemaDiagram';
import { layoutSchema, pathPointer, type CanvasCard, type CanvasRow } from './schema-canvas-layout';
import type { Schema, SchemaPath } from './schema-operations';

interface CanvasProps {
  schema: Schema;
  axis: 'Input' | 'Output';
  selected: SchemaPath;
  onSelect: (path: SchemaPath) => void;
  disabled: boolean;
  problem?: string | null;
  addButton: ReactNode;
  inspector: ReactNode;
  examples: ReactNode;
}

// Only follow internal pointers produced by the projection. Never dereference a schema URI.
function definitionAt(schema: Schema, id: string): unknown {
  let value: unknown = schema;
  for (const raw of id.split('/').slice(1)) {
    const key = raw.replaceAll('~1', '/').replaceAll('~0', '~');
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, key)) return;
    value = (value as Schema)[key];
  }
  return value;
}

export function SchemaCanvas({
  schema,
  axis,
  selected,
  onSelect,
  disabled,
  problem,
  addButton,
  inspector,
  examples,
}: CanvasProps) {
  const layout = useMemo(() => layoutSchema(schema), [schema]);
  const [definition, setDefinition] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const [positions, setPositions] = useState<Map<string, { x: number; y: number }>>(() => new Map());
  const dialog = useRef<HTMLDialogElement>(null);
  const inline = useRef<HTMLDivElement>(null);
  const inspectorPanel = useRef<HTMLElement>(null);
  const restore = useRef(false);
  const details = definition && definitionAt(schema, definition);
  const readOnly = details !== undefined;
  const active = readOnly && definition ? definition : pathPointer(selected);
  const target = useMemo(() => {
    for (const card of layout.cards) {
      const row = card.rows.find((row) => row.id === active);
      if (row?.target && row.target !== active) return layout.cards.find((candidate) => candidate.id === row.target);
    }
  }, [layout, active]);

  function select(item: CanvasCard | CanvasRow) {
    if (disabled) return;
    if (inspectorPanel.current) inspectorPanel.current.scrollTop = 0;
    setDefinition(item.path ? undefined : item.id);
    if (item.path) onSelect(item.path);
  }

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (modal) {
      modal.showModal();
      restore.current = true;
      return () => modal.close();
    }
    if (restore.current) {
      inline.current?.querySelector<HTMLButtonElement>('[aria-label="Expand canvas"]')?.focus();
      restore.current = false;
    }
  }, [expanded]);

  const body = (
    <div
      className={
        expanded
          ? 'grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_minmax(0,45%)] md:grid-cols-[minmax(0,1fr)_minmax(290px,26%)] md:grid-rows-1'
          : ''
      }
    >
      <section aria-label="Schema canvas" className="flex min-h-0 min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/25 px-3 py-1.5 text-[11px] text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {layout.cards.length} {layout.cards.length === 1 ? 'card' : 'cards'}
            </span>
            <span>
              <b className="text-rose-600 dark:text-rose-400">*</b> Required
            </span>
            {layout.edges.some((edge) => edge.reference) && (
              <span className="flex items-center gap-1">
                <span className="w-4 border-t border-dashed border-current" />
                Reference
              </span>
            )}
          </div>
          {positions.size > 0 && (
            <button
              type="button"
              className="rounded px-1 font-medium text-foreground hover:bg-muted"
              onClick={() => setPositions(new Map())}
            >
              Auto arrange
            </button>
          )}
        </div>
        {layout.truncated && (
          <p role="status" className="px-3 py-1.5 text-xs">
            Partial diagram. Open JSON to see the entire schema.
          </p>
        )}
        <div className="min-h-0 flex-1">
          <SchemaDiagram
            layout={layout}
            active={active}
            positions={positions}
            onMove={(id, point) => setPositions((previous) => new Map(previous).set(id, point))}
            onSelect={select}
            disabled={disabled}
            expanded={expanded}
            onExpand={() => setExpanded(!expanded)}
          />
        </div>
      </section>
      <section
        ref={inspectorPanel}
        aria-label="Field inspector"
        className={
          'min-w-0 border-t border-border bg-card ' +
          (expanded ? 'overflow-y-auto overscroll-contain md:border-l md:border-t-0' : '')
        }
      >
        {target && (
          <button
            type="button"
            disabled={disabled}
            className="block w-full border-b border-border bg-muted/40 px-3 py-2 text-left font-medium hover:underline [overflow-wrap:anywhere]"
            onClick={() => select(target)}
          >
            Follow reference to {target.label}
          </button>
        )}
        {readOnly ? (
          <div className="space-y-3 p-3">
            <code className="block font-medium [overflow-wrap:anywhere]">{definition}</code>
            <p className="text-muted-foreground">Edit this definition in JSON to keep its references intact.</p>
            <pre className="max-h-96 overflow-auto rounded-md bg-muted p-3 text-xs">
              {JSON.stringify(details, null, 2)}
            </pre>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
              <div aria-label="Selected field" className="flex min-w-0 flex-wrap items-center gap-1 font-mono">
                {['Root', ...selected].map((part, index) => (
                  <span key={index} className="inline-flex min-w-0 max-w-full items-center gap-1">
                    {index > 0 && (
                      <span aria-hidden="true" className="text-muted-foreground">
                        ›
                      </span>
                    )}
                    {index < selected.length ? (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onSelect(selected.slice(0, index))}
                        className="truncate rounded text-muted-foreground hover:underline"
                      >
                        {part ?? 'Items'}
                      </button>
                    ) : (
                      <strong className="truncate">{part ?? 'Items'}</strong>
                    )}
                  </span>
                ))}
              </div>
              {addButton}
            </div>
            {inspector}
            {examples}
          </>
        )}
        {expanded && problem && (
          <p role="alert" className="p-3 text-destructive [overflow-wrap:anywhere]">
            {problem}
          </p>
        )}
      </section>
    </div>
  );

  if (!expanded) return <div ref={inline}>{body}</div>;
  return (
    <dialog
      ref={dialog}
      role="dialog"
      aria-label={axis + ' schema canvas'}
      data-schema-canvas
      className="fixed inset-0 m-auto h-dvh max-h-dvh w-screen max-w-full overflow-hidden bg-card p-0 text-xs text-foreground shadow-xl backdrop:bg-black/40 open:flex open:flex-col sm:h-[94dvh] sm:w-[96vw] sm:rounded-xl sm:border sm:border-border"
      onCancel={(event) => {
        event.preventDefault();
        setExpanded(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.stopPropagation();
          setExpanded(false);
        }
        // Keep native form submission and browser Save out of a nested tool editor.
        if (
          (event.key === 'Enter' && event.target instanceof HTMLInputElement) ||
          ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's')
        )
          event.preventDefault();
      }}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h4 className="text-sm font-semibold tracking-tight">{axis} schema</h4>
        <span className="hidden text-muted-foreground sm:inline">
          Drag a header to move a card. Changes stay in your draft.
        </span>
        <button
          type="button"
          className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground"
          onClick={() => setExpanded(false)}
        >
          Return to draft
        </button>
      </div>
      {body}
    </dialog>
  );
}
