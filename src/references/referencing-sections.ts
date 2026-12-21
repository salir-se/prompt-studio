import type { PromptGraphModel, PromptGraphNode } from '@prompt-studio/prompts';

export function referencingSections(model: PromptGraphModel, target: string) {
  return model.edges
    .filter((edge) => edge.kind !== 'contains' && edge.target === target)
    .map((edge) => model.nodes.find((candidate) => candidate.id === edge.source))
    .filter((candidate): candidate is PromptGraphNode => candidate !== undefined);
}
