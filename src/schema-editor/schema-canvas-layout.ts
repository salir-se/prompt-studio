import { fieldType, isNullable, isObject, type Schema, type SchemaPath } from './schema-operations';

export const CARD_WIDTH = 220;
export const HEADER_HEIGHT = 38;
export const ROW_HEIGHT = 32;
export const FOOTER_HEIGHT = 8;
const COLUMN_GAP = 64;
const CARD_GAP = 28;
const MAX_CARDS = 500;
const MAX_ROWS = 1500;
const MAX_DEPTH = 64;

export interface CanvasRow {
  id: string;
  label: string;
  type: string;
  required: boolean;
  nullable: boolean;
  path?: SchemaPath;
  target?: string;
}

export interface CanvasCard {
  id: string;
  label: string;
  type: string;
  path?: SchemaPath;
  x: number;
  y: number;
  rows: CanvasRow[];
}

export interface CanvasEdge {
  from: string;
  row: number;
  to: string;
  reference: boolean;
}

interface Entry {
  id: string;
  label: string;
  value: unknown;
  path?: SchemaPath;
  depth: number;
  resource: string;
  children: Entry[];
  definition?: boolean;
  required?: boolean;
  ref?: string;
}

function escapeKey(key: string) {
  return key.replaceAll('~', '~0').replaceAll('/', '~1');
}

export function pathPointer(path: SchemaPath): string {
  return path.reduce<string>((id, part) => id + (part === null ? '/items' : '/properties/' + escapeKey(part)), '#');
}

// The graph uses unencoded JSON pointers as ids. Resolve only fragments of the same resource.
function pointer(resource: string, ref: string) {
  if (!ref.startsWith('#')) return;
  try {
    const fragment = decodeURIComponent(ref.slice(1));
    if (!fragment || fragment.startsWith('/')) return resource + fragment;
  } catch {
    // Malformed fragments stay visible as text, with no edge.
  }
}

const compositions = ['allOf', 'anyOf', 'oneOf'];
function displayType(value: unknown): string {
  if (value === undefined) return 'any';
  if (typeof value === 'boolean') return value ? 'any' : 'never';
  if (!isObject(value)) return 'JSON';
  const type = fieldType(value);
  if (type !== 'unknown') return type;
  return compositions.find((key) => Array.isArray(value[key])) ?? (typeof value.$ref === 'string' ? '$ref' : 'JSON');
}

// Collect only physical children. References are connected after all card ids are known,
// so even mutually recursive definitions and pointers to later fields need no recursion.
function collect(schema: Schema) {
  const entries: Entry[] = [{ id: '#', label: 'Root', path: [], value: schema, depth: 0, resource: '#', children: [] }];
  const referenced = new Set<string>();
  let truncated = false;
  for (const entry of entries) {
    const { value, id, path, depth } = entry;
    if (!isObject(value)) continue;
    const type = fieldType(value);
    const resource = value.$id ? id : entry.resource;
    if (typeof value.$ref === 'string') {
      entry.ref = pointer(resource, value.$ref);
      if (entry.ref) referenced.add(entry.ref);
    }
    // Field edits preserve rules for other types. Keep those inactive branches out of the graph.
    const required = new Set(Array.isArray(value.required) ? value.required : []);
    function append(child: Pick<Entry, 'id' | 'label' | 'value' | 'path' | 'required' | 'definition'>) {
      if (depth >= MAX_DEPTH || entries.length > MAX_ROWS) {
        truncated = true;
        return false;
      }
      const next = { ...child, resource, depth: depth + 1, children: [] };
      entries.push(next);
      if (!child.definition) entry.children.push(next);
      return true;
    }
    for (const key of ['properties', '$defs', 'definitions']) {
      const fields = value[key];
      if (!isObject(fields)) continue;
      const definition = key !== 'properties';
      if (!definition && type !== 'object' && type !== 'unknown') continue;
      for (const name in fields) {
        if (!Object.hasOwn(fields, name)) continue;
        const added = append({
          id: id + '/' + key + '/' + escapeKey(name),
          label: name || '""',
          value: fields[name],
          definition,
          path: !definition && type === 'object' && path ? [...path, name] : undefined,
          required: !definition && required.has(name),
        });
        if (!added) break;
      }
    }
    // Omitted items is a virtual edit target only. It cannot be inspected as a JSON pointer.
    const itemsPath = type === 'array' && path ? [...path, null] : undefined;
    if (itemsPath || ((type === 'array' || type === 'unknown') && value.items !== undefined)) {
      append({
        id: id + '/items',
        label: 'Items',
        value: value.items,
        path: itemsPath,
      });
    }
    for (const key of compositions) {
      const options = value[key];
      if (!Array.isArray(options)) continue;
      for (const [index, option] of options.entries()) {
        if (!append({ id: id + '/' + key + '/' + index, label: key + ' ' + (index + 1), value: option })) break;
      }
    }
  }
  return { entries, referenced, truncated };
}

export function cardHeight(card: CanvasCard) {
  return HEADER_HEIGHT + card.rows.length * ROW_HEIGHT + FOOTER_HEIGHT;
}

function position(columns: CanvasCard[][]) {
  const step = (card: CanvasCard) => cardHeight(card) + CARD_GAP;
  const heights = columns.map((column) => column.reduce((total, card) => total + step(card), -CARD_GAP));
  const height = Math.max(...heights);
  columns.forEach((column, i) => {
    // Center small graphs but keep the root near the top in a large, scrollable diagram.
    let y = Math.min(96, (height - heights[i]) / 2);
    for (const card of column) {
      card.x = i * (CARD_WIDTH + COLUMN_GAP);
      card.y = y;
      y += step(card);
    }
  });
  return { width: columns.length * (CARD_WIDTH + COLUMN_GAP) - COLUMN_GAP, height };
}

export function layoutSchema(schema: Schema) {
  const projection = collect(schema);
  const byId = new Map<string, CanvasCard>();
  const columns: CanvasCard[][] = [];
  const edges: CanvasEdge[] = [];
  let truncated = projection.truncated;
  for (const { id, label, value, path, depth, children, definition } of projection.entries) {
    if (value === undefined) continue;
    const type = displayType(value);
    const container = children.length || type === 'object' || type === 'array';
    if (depth && !definition && !container && !projection.referenced.has(id)) continue;
    if (byId.size >= MAX_CARDS) {
      truncated = true;
      break;
    }
    const card: CanvasCard = { id, label, path, type, x: 0, y: 0, rows: [] };
    byId.set(id, card);
    (columns[depth] ??= []).push(card);
  }
  let remaining = MAX_ROWS;
  for (const entry of projection.entries) {
    const card = byId.get(entry.id);
    if (!card) continue;
    const row = (data: CanvasRow, target: CanvasCard | undefined, reference: boolean) => {
      if (!remaining) {
        truncated = true;
        return;
      }
      remaining--;
      if (target) {
        data.target = target.id;
        edges.push({ from: entry.id, row: card.rows.length, to: target.id, reference });
      }
      card.rows.push(data);
    };
    if (isObject(entry.value) && typeof entry.value.$ref === 'string') {
      const target = byId.get(entry.ref ?? '');
      row(
        {
          id: entry.id + '/$ref',
          label: '$ref',
          type: target?.label ?? entry.value.$ref,
          required: false,
          nullable: false,
        },
        target,
        true,
      );
    }
    for (const child of entry.children) {
      const { id, label, path, value } = child;
      const direct = byId.get(id);
      const ref = isObject(value) && typeof value.$ref === 'string' ? value.$ref : undefined;
      const target = direct ?? byId.get(child.ref ?? '');
      row(
        {
          id,
          label,
          path,
          type: !direct && ref !== undefined ? (target?.label ?? ref) : displayType(value),
          required: !!child.required,
          nullable: isObject(value) && isNullable(value),
        },
        target,
        !direct,
      );
    }
  }
  // A definition can sit below a scalar row, leaving no cards at an intermediate depth.
  return { cards: [...byId.values()], edges, truncated, ...position(columns.filter(Boolean)) };
}
