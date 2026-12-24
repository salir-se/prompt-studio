import { useRef, useState } from 'react';
import { SchemaViewport } from './SchemaViewport';
import {
  CARD_WIDTH,
  cardHeight,
  HEADER_HEIGHT,
  ROW_HEIGHT,
  type CanvasCard,
  type CanvasRow,
  type layoutSchema,
} from './schema-canvas-layout';

type Point = { x: number; y: number };
interface DiagramProps {
  layout: ReturnType<typeof layoutSchema>;
  positions: Map<string, Point>;
  active: string;
  disabled: boolean;
  expanded: boolean;
  onExpand: () => void;
  onSelect: (item: CanvasCard | CanvasRow) => void;
  onMove: (id: string, point: Point) => void;
}

// Reference edges may point back to the same card or an earlier column.
function connector(from: CanvasCard, row: number, to: CanvasCard) {
  const x = from.x + CARD_WIDTH;
  const y = from.y + HEADER_HEIGHT + (row + 0.5) * ROW_HEIGHT;
  const end = to.y + HEADER_HEIGHT / 2;
  if (to.x > x) {
    const mid = (x + to.x) / 2;
    return `M${x},${y} C${mid},${y} ${mid},${end} ${to.x},${end}`;
  }
  const top = Math.min(from.y, to.y) - 13;
  return `M${x},${y} C${x + 24},${y} ${x + 24},${top} ${x},${top} H${to.x} C${to.x - 22},${top} ${to.x - 22},${end} ${to.x},${end}`;
}

function badge(type: string) {
  if (type === 'object') return '{}';
  if (type === 'array') return '[]';
  if (type === 'string') return 'Aa';
  if (type === 'number' || type === 'integer') return '#';
  return '◆';
}

function SchemaCard({
  card,
  active,
  onMove,
  onSelect,
  disabled,
}: Pick<DiagramProps, 'onMove' | 'onSelect' | 'active' | 'disabled'> & { card: CanvasCard }) {
  const drag = useRef<{ start: Point; origin: Point; zoom: number; pointer: number; moved: boolean } | null>(null);
  const selected = active === card.id || card.rows.some((row) => row.id === active);
  const indigo = card.type === 'array' || !card.path;
  return (
    <div
      data-canvas-card={card.id}
      style={{ left: card.x, top: card.y, width: CARD_WIDTH, height: cardHeight(card) }}
      className={
        'absolute rounded-xl bg-card text-xs shadow-md ring-1 ' +
        (selected ? 'z-10 ring-teal-600 dark:ring-teal-400' : 'ring-border')
      }
    >
      <button
        type="button"
        aria-label={'Select ' + card.label}
        title={card.label + ' · ' + card.type + ' — Drag to move'}
        style={{ height: HEADER_HEIGHT }}
        disabled={disabled}
        aria-pressed={active === card.id}
        className="flex min-h-0! w-full cursor-grab items-center gap-2 rounded-t-xl border-b border-border bg-muted/60 px-2.5 hover:bg-muted active:cursor-grabbing aria-pressed:bg-teal-500/15"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          const zoom = event.currentTarget.getBoundingClientRect().width / CARD_WIDTH || 1;
          drag.current = {
            start: { x: event.clientX, y: event.clientY },
            origin: { x: card.x, y: card.y },
            pointer: event.pointerId,
            zoom,
            moved: false,
          };
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={(event) => {
          const state = drag.current;
          if (!state || event.pointerId !== state.pointer || !event.buttons) return;
          const dx = event.clientX - state.start.x;
          const dy = event.clientY - state.start.y;
          if (!state.moved && Math.hypot(dx, dy) < 4) return;
          state.moved = true;
          onMove(card.id, {
            x: state.origin.x + dx / state.zoom,
            y: state.origin.y + dy / state.zoom,
          });
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onClick={(event) => {
          if (!drag.current?.moved || event.detail === 0) onSelect(card);
          drag.current = null;
        }}
      >
        <span
          aria-hidden="true"
          className={
            'shrink-0 rounded px-1.5 py-0.5 font-mono font-semibold ' +
            (indigo
              ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
              : 'bg-teal-500/10 text-teal-700 dark:text-teal-300')
          }
        >
          {badge(card.type)}
        </span>
        <span className="truncate font-semibold">{card.label}</span>
        <span className="ml-auto max-w-[42%] truncate font-mono text-[11px] text-muted-foreground">{card.type}</span>
      </button>
      {card.rows.map((row) => (
        <button
          type="button"
          key={row.id}
          disabled={disabled}
          style={{ height: ROW_HEIGHT }}
          aria-label={row.path?.at(-1) === null ? 'Edit array items' : (row.path ? 'Edit ' : 'Inspect ') + row.label}
          aria-pressed={row.id === active}
          title={row.label + ' · ' + row.type + (row.nullable ? ' | null' : '') + (row.required ? ' · required' : '')}
          className="relative flex min-h-0! w-full items-center gap-1 px-3 text-left font-mono hover:bg-muted aria-pressed:bg-teal-500/15 aria-pressed:text-teal-900 dark:aria-pressed:text-teal-100"
          onClick={() => onSelect(row)}
        >
          <span className="truncate">{row.label}</span>
          {row.required && <strong className="text-rose-600 dark:text-rose-400">*</strong>}
          <span
            className={
              'ml-auto max-w-[48%] shrink-0 truncate text-[11px] ' +
              (row.target ? 'text-indigo-700 dark:text-indigo-300' : 'text-muted-foreground')
            }
          >
            {row.type}
            {row.nullable ? ' | null' : ''}
          </span>
          {row.target && (
            <span className="absolute -right-1 size-2 rounded-full bg-teal-600 ring-2 ring-card dark:bg-teal-400" />
          )}
        </button>
      ))}
    </div>
  );
}

export function SchemaDiagram({ layout, positions, active, onMove, onSelect, disabled, ...viewport }: DiagramProps) {
  const [moving, setMoving] = useState(false);
  const cards = layout.cards.map((card) => (positions.has(card.id) ? { ...card, ...positions.get(card.id) } : card));
  const byId = new Map(cards.map((card) => [card.id, card]));

  let focusRect;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const card of cards) {
    left = Math.min(left, card.x);
    top = Math.min(top, card.y);
    right = Math.max(right, card.x + CARD_WIDTH);
    bottom = Math.max(bottom, card.y + cardHeight(card));
    const row = card.rows.findIndex((item) => item.id === active);
    if (card.id === active || row !== -1) {
      focusRect = {
        x: card.x,
        y: card.y + (row < 0 ? 0 : HEADER_HEIGHT + row * ROW_HEIGHT),
        width: CARD_WIDTH,
        height: row < 0 ? HEADER_HEIGHT : ROW_HEIGHT,
      };
    }
  }

  const width = right - left;
  const height = bottom - top;
  return (
    <SchemaViewport
      {...viewport}
      left={left}
      top={top}
      width={width}
      height={height}
      focusRect={moving ? undefined : focusRect}
    >
      <svg
        aria-hidden="true"
        width={width}
        height={height}
        className="pointer-events-none absolute overflow-visible"
        fill="none"
      >
        {layout.edges.map((edge) => {
          const from = byId.get(edge.from)!;
          const to = byId.get(edge.to)!;
          const highlighted =
            active === from.rows[edge.row].id ||
            active === to.id ||
            (!edge.reference && active.startsWith(to.id + '/'));
          return (
            <path
              key={from.id + ':' + edge.row}
              d={connector(from, edge.row, to)}
              stroke="currentColor"
              strokeWidth={highlighted ? 2.5 : 1.6}
              strokeDasharray={edge.reference ? '5 4' : undefined}
              className={highlighted ? 'text-teal-600 dark:text-teal-400' : 'text-muted-foreground/65'}
            />
          );
        })}
      </svg>
      <div
        onPointerUp={() => setMoving(false)}
        onPointerCancel={() => setMoving(false)}
        onLostPointerCapture={() => setMoving(false)}
      >
        {cards.map((card) => (
          <SchemaCard
            key={card.id}
            card={card}
            active={active}
            disabled={disabled}
            onMove={(id, point) => {
              setMoving(true);
              onMove(id, point);
            }}
            onSelect={onSelect}
          />
        ))}
      </div>
    </SchemaViewport>
  );
}
