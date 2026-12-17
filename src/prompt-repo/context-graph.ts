import type { ContextGraph } from './project-definitions';
import type { PromptDocument } from './prompt-repo-client';

export function contextMap(graph: ContextGraph, documents: readonly Pick<PromptDocument, 'id' | 'path'>[]) {
  const paths = new Map(documents.map((doc) => [doc.id, doc.path]));
  const issues = new Set<string>();
  const entries = new Set(graph.entryPoints);
  const outgoing = new Map<string, ContextGraph['edges']>();
  const pending = new Map<string, number>();
  for (const id of entries) outgoing.set(id, []);
  for (const edge of graph.edges) {
    if (!outgoing.has(edge.from)) outgoing.set(edge.from, []);
    outgoing.get(edge.from)!.push(edge);
    const path = paths.get(edge.to);
    if (path && edge.path && path !== edge.path)
      issues.add(`Stale path for ${edge.to}. Expected ${path}, found ${edge.path}.`);
    if (edge.kind === 'ordered') pending.set(edge.to, (pending.get(edge.to) ?? 0) + 1);
  }
  const ids = new Set([...outgoing.keys(), ...graph.edges.map((edge) => edge.to)]);
  for (const id of ids) if (!paths.has(id)) issues.add(`Unknown document “${id}”.`);
  // Only an explicit ordering constraint requires a DAG. A wake or delegation can revisit a document.
  const ready = [...ids].filter((id) => !pending.has(id));
  for (const id of ready) {
    for (const edge of outgoing.get(id) ?? []) {
      if (edge.kind !== 'ordered') continue;
      const count = pending.get(edge.to)! - 1;
      pending.set(edge.to, count);
      if (count === 0) ready.push(edge.to);
    }
  }
  if (ready.length !== ids.size)
    issues.add('Circular ordering. Change a return edge to a wake or conditional relationship if it can repeat.');
  return { entries, outgoing, paths, issues: [...issues] };
}
