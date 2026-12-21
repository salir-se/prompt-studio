import type { PromptGraphModel, PromptGraphNode } from '@prompt-studio/prompts';
import {
  LABEL_NODE_HEIGHT,
  LABEL_NODE_WIDTH,
  LAYOUT_COLLAPSED_CARD_HEIGHT,
  SECTION_NODE_HEIGHT,
  SECTION_NODE_WIDTH,
  type LayoutMeasurements,
  type LayoutPosition,
} from './layout';

const QUARTER = Math.PI / 2;
// Stretch the quadrant to match the landscape cards. Angles increase clockwise in screen space.
const ASPECT = 1.65;
const GAP = 40;

interface Branch {
  node: PromptGraphNode;
  children: Branch[];
  owners: Branch[];
  weight: number;
  start: number;
  angle: number;
}

function tree(model: PromptGraphModel) {
  const branches = new Map<string, Branch>();
  for (const node of model.nodes) {
    branches.set(node.id, { node, children: [], owners: [], weight: 0, start: 0, angle: QUARTER / 2 });
  }
  const root = [...branches.values()].find((b) => b.node.kind === 'root');
  const references: Branch[] = [];
  const levels: Branch[][] = [];
  for (const branch of branches.values()) {
    const { node } = branch;
    if (branch === root) continue;
    if (node.kind !== 'section' && node.kind !== 'root') {
      references.push(branch);
      continue;
    }
    const parent = branches.get(node.parentId ?? '');
    if (parent && parent !== root && parent.node.kind === 'section') parent.children.push(branch);
    else (levels[0] ??= []).push(branch);
  }
  // Breadth-first traversal preserves source order, including for disconnected sections.
  const visited = new Set<Branch>();
  for (const level of levels) {
    const next: Branch[] = [];
    for (const branch of level) {
      visited.add(branch);
      next.push(...branch.children);
    }
    if (next.length) levels.push(next);
  }
  // A cyclic parent chain is unreachable from a root. Give each orphan one independent slot.
  for (const branch of branches.values()) {
    if (branch.node.kind === 'section' && !visited.has(branch)) {
      branch.children = [];
      (levels[0] ??= []).push(branch);
    }
  }
  for (const edge of model.edges) {
    if (edge.kind === 'contains') continue;
    const owner = branches.get(edge.source);
    const target = branches.get(edge.target);
    if (owner && target) target.owners.push(owner);
  }
  // A shared dependency occupies just one place on the outer arc.
  for (const ref of references) for (const owner of ref.owners) owner.weight += 1 / ref.owners.length;
  for (const level of [...levels].reverse()) {
    for (const branch of level) {
      branch.weight = Math.max(1, branch.weight + branch.children.reduce((sum, c) => sum + c.weight, 0));
    }
  }
  // Every section gets a contiguous sector. Its direct dependencies use the
  // leading slots, followed by its child sections in Markdown order.
  const top = levels[0] ?? [];
  const total = top.reduce((sum, c) => sum + c.weight, root?.weight ?? 0);
  const unit = QUARTER / Math.max(1, total);
  function divide(children: Branch[], start: number) {
    for (const child of children) {
      child.start = start;
      child.angle = start + (child.weight * unit) / 2;
      start += child.weight * unit;
    }
  }
  divide(top, (root?.weight ?? 0) * unit);
  for (const level of levels) {
    for (const parent of level) {
      const owned = parent.weight - parent.children.reduce((sum, c) => sum + c.weight, 0);
      divide(parent.children, parent.start + owned * unit);
    }
  }
  // Place shared files midway between their owners' allotted slots.
  const cursor = new Map<Branch, number>();
  for (const ref of references) {
    if (!ref.owners.length) continue;
    const step = unit / ref.owners.length;
    let angle = 0;
    for (const owner of ref.owners) {
      const start = cursor.get(owner) ?? owner.start;
      angle += start + step / 2;
      cursor.set(owner, start + step);
    }
    ref.angle = angle / ref.owners.length;
  }
  if (references.length) levels.push(references.sort((a, b) => a.angle - b.angle));
  return { root, levels };
}

// Along a quarter ellipse x decreases and y increases. The next box clears its
// predecessor as soon as either axis has enough space. Pack from both ends
// to bound the preferred angle without pushing the final node off the arc.
function arc(count: number, width: number, height: number, minimum: number) {
  function advance(angle: number, rx: number, ry: number, w: number, h: number) {
    const x = Math.cos(angle) - w / rx;
    const y = Math.sin(angle) + h / ry;
    return Math.min(x >= 0 ? Math.acos(x) : Infinity, y <= 1 ? Math.asin(y) : Infinity);
  }
  // At this upper bound the full row fits on the first half of the arc by y alone.
  const limit = minimum + 2 * count * (height + GAP);
  for (let radius = minimum; radius <= limit; radius = Math.min(limit, radius * 1.08)) {
    const rx = radius * ASPECT;
    const first = Math.asin((height / 2 + GAP) / radius);
    const last = Math.acos((width / 2 + GAP) / rx);
    const limits = [last];
    for (let i = 1; i < count; i++) {
      const delta = advance(QUARTER - limits[i - 1], radius, rx, height + GAP, width + GAP);
      if (!Number.isFinite(delta)) break;
      limits.push(QUARTER - delta);
    }
    if (limits.length !== count || limits[count - 1] < first) {
      if (radius === limit) break;
      continue;
    }
    let low = first;
    return {
      radius,
      place(preferred: number) {
        const angle = Math.max(low, Math.min(preferred, limits.pop()!));
        low = advance(angle, rx, radius, width + GAP, height + GAP);
        return { x: rx * Math.cos(angle), y: radius * Math.sin(angle) };
      },
    };
  }
  throw new Error('Invalid radial node dimensions.');
}

/** Upper-left document, one arc per section depth and one shared dependency arc. */
export function radialLayout(
  model: PromptGraphModel,
  collapsed: ReadonlySet<string> = new Set(),
  sizes: LayoutMeasurements = {},
) {
  const points = new Map<string, LayoutPosition>();
  const { root, levels } = tree(model);
  if (root) points.set(root.node.id, { x: 0, y: 0 });
  let outer = Math.hypot(LABEL_NODE_WIDTH / ASPECT, LABEL_NODE_HEIGHT);
  for (const level of levels) {
    let width = 0,
      height = 0;
    for (const { node } of level) {
      const section = node.kind === 'section';
      width = Math.max(width, sizes.nodeWidths?.get(node.id) ?? (section ? SECTION_NODE_WIDTH : LABEL_NODE_WIDTH));
      height = Math.max(
        height,
        section && collapsed.has(node.id)
          ? LAYOUT_COLLAPSED_CARD_HEIGHT
          : (sizes.nodeHeights?.get(node.id) ?? (section ? SECTION_NODE_HEIGHT : LABEL_NODE_HEIGHT)),
      );
    }
    // In coordinates scaled by ASPECT, the enclosing half-diagonals bound adjacent rings.
    const half = Math.hypot(width / ASPECT, height) / 2;
    const ring = arc(level.length, width, height, outer + half + GAP * 2);
    outer = ring.radius + half;
    for (const branch of level) {
      const center = ring.place(branch.angle);
      points.set(branch.node.id, { x: Math.round(center.x - width / 2), y: Math.round(center.y - height / 2) });
    }
  }
  return points;
}
