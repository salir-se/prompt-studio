import type { PromptGraphModel } from '@prompt-studio/prompts';

export const TOOL_GROUP_ID = 'tool-group';

/** Canvas-only projection. A tool shared by multiple sections counts once. */
export function groupTools(model: PromptGraphModel): PromptGraphModel {
  const tools = new Set(model.nodes.filter((node) => node.kind === 'tool').map((node) => node.id));
  if (tools.size < 2) return model;

  const nodes = model.nodes.filter((node) => node.kind !== 'tool');
  const label = `Tools (${tools.size}) · Expand`;
  nodes.push({ id: TOOL_GROUP_ID, kind: 'tool', label, data: { kind: 'tool', name: label } });

  const sources = new Set<string>();
  const edges: PromptGraphModel['edges'] = [];
  for (const edge of model.edges) {
    if (!tools.has(edge.target)) {
      edges.push(edge);
    } else if (!sources.has(edge.source)) {
      sources.add(edge.source);
      edges.push({ id: `group:${edge.source}`, kind: 'declares', source: edge.source, target: TOOL_GROUP_ID });
    }
  }
  return { nodes, edges };
}
