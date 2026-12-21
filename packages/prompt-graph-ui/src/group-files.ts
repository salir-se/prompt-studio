import type { PromptGraphEdge, PromptGraphModel, PromptGraphNode } from '@prompt-studio/prompts';

interface FileGroup {
  memberIds: string[];
  paths: string[];
  state?: string;
}

function relationship(edge: PromptGraphEdge) {
  return JSON.stringify([edge.source, edge.label]);
}

/** Canvas-only projection. Undefined means the user hasn't requested bulk collapse. */
export function groupFiles(
  model: PromptGraphModel,
  expanded: ReadonlySet<string> | undefined,
  resolutions?: ReadonlyMap<string, { state: string; path?: string }>,
) {
  const groups = new Map<string, FileGroup>();
  const groupByMember = new Map<string, string>();
  if (!expanded) return { model, groups, groupByMember };

  // Only reference leaves can be replaced without losing other relationships.
  const excluded = new Set<string>();
  const incoming = new Map<string, Set<string>>();
  for (const edge of model.edges) {
    excluded.add(edge.source);
    if (edge.kind !== 'references') {
      excluded.add(edge.target);
      continue;
    }
    const links = incoming.get(edge.target) ?? new Set<string>();
    links.add(relationship(edge));
    incoming.set(edge.target, links);
  }

  for (const node of model.nodes) {
    const links = incoming.get(node.id);
    if (node.data.kind !== 'file' || !links || excluded.has(node.id)) continue;
    const state = resolutions?.get(node.id)?.state;
    // Each source must refer to every member in the same way, regardless of traversal order.
    const key = JSON.stringify([state, node.data.loadBeforeBody, [...links].sort()]);
    const id = 'file-group:' + encodeURIComponent(key);
    if (expanded.has(id)) continue;
    const group = groups.get(id) ?? { memberIds: [], paths: [], state };
    group.memberIds.push(node.id);
    group.paths.push(node.data.path);
    groups.set(id, group);
  }
  for (const [id, group] of groups) {
    if (group.memberIds.length < 2) {
      groups.delete(id);
      continue;
    }
    for (const member of group.memberIds) groupByMember.set(member, id);
  }
  if (!groups.size) return { model, groups, groupByMember };

  const nodes: PromptGraphNode[] = [];
  for (const node of model.nodes) {
    const id = groupByMember.get(node.id);
    if (!id || node.data.kind !== 'file') {
      nodes.push(node);
      continue;
    }
    const { memberIds, paths } = groups.get(id)!;
    if (node.id !== memberIds[0]) continue;
    const files = new Set(paths.map((path, i) => resolutions?.get(memberIds[i])?.path ?? path.split('#')[0]));
    const count = files.size === 1 ? '1 file' : `${files.size} files`;
    const label = paths.length === files.size ? count : `${count} · ${paths.length} links`;
    nodes.push({ id, label, kind: 'file', data: { ...node.data, path: label } });
  }

  const edges: PromptGraphModel['edges'] = [];
  const seen = new Set<string>();
  for (const edge of model.edges) {
    const target = groupByMember.get(edge.target);
    if (!target) {
      edges.push(edge);
      continue;
    }
    const id = `${target}:${encodeURIComponent(relationship(edge))}`;
    if (seen.has(id)) continue;
    seen.add(id);
    edges.push({ ...edge, id, target });
  }
  return { model: { nodes, edges }, groups, groupByMember };
}
