import { isContextMarkdown, isHostEffect, type FileEffect, type ContextGraph } from './project-definitions';
import type { PromptDocument } from './prompt-repo-client';

export function contextMap(graph: ContextGraph, documents: readonly Pick<PromptDocument, 'id' | 'path'>[]) {
  const paths = new Map(documents.map((doc) => [doc.id, doc.path]));
  for (const [id, effect] of Object.entries(graph.effects ?? {})) paths.set(id, effect.path);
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

export function contextFiles(documents: readonly Pick<PromptDocument, 'id' | 'path'>[], files: readonly string[] = []) {
  const known = new Set(documents.map((doc) => doc.path));
  return [
    ...documents,
    ...files
      .filter((path) => isContextMarkdown(path) && !known.has(path))
      .map((path) => ({ id: 'file:' + path, path })),
  ];
}

// A linear run can be edited without guessing an order between sibling branches.
export function loadingSequences(graph: ContextGraph) {
  const incoming = new Map<string, number>();
  const next = new Map<string, string[]>();
  const ids = new Set(graph.entryPoints);
  const sources = new Set(graph.edges.map((edge) => edge.from));
  for (const edge of graph.edges) {
    ids.add(edge.from);
    ids.add(edge.to);
    if (edge.kind !== 'ordered') continue;
    incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1);
    const targets = next.get(edge.from) ?? [];
    targets.push(edge.to);
    next.set(edge.from, targets);
  }
  const visited = new Set<string>();
  const sequences: string[][] = [];
  for (const id of [...graph.entryPoints, ...[...ids].filter((id) => !incoming.has(id)), ...ids]) {
    if (visited.has(id) || (!graph.entryPoints.includes(id) && !sources.has(id))) continue;
    const steps: string[] = [];
    let current = id;
    while (!visited.has(current)) {
      visited.add(current);
      steps.push(current);
      const targets = next.get(current);
      if (targets?.length !== 1 || incoming.get(targets[0]) !== 1 || graph.entryPoints.includes(targets[0])) break;
      current = targets[0];
    }
    sequences.push(steps);
  }
  return sequences;
}

// A custom trigger, session or provenance describes a particular pair. Don't silently retarget it.
export function isSimpleLink(edge: ContextGraph['edges'][number]) {
  return edge.kind === 'ordered' && edge.trigger === 'Load next' && !edge.source && !edge.session && !edge.path;
}

export function canEditSequence(graph: ContextGraph, steps: string[]) {
  const members = new Set(steps);
  return (
    graph.entryPoints.includes(steps[0]) &&
    graph.edges.every((edge) => {
      if (edge.kind !== 'ordered' || (!members.has(edge.from) && !members.has(edge.to))) return true;
      return members.has(edge.from) && members.has(edge.to) && isSimpleLink(edge);
    })
  );
}

export function replaceSequence(graph: ContextGraph, previous: string[], steps: string[]): ContextGraph {
  const previousTargets = new Set(previous.slice(1));
  const links = new Map<string, ContextGraph['edges'][number]>();
  const edges = graph.edges.filter((edge) => {
    if (edge.kind !== 'ordered' || !previousTargets.has(edge.to)) return true;
    links.set(edge.to, edge);
    return false;
  });
  const entryPoints = previous.length
    ? graph.entryPoints.flatMap((id) => (id === previous[0] ? steps.slice(0, 1) : [id]))
    : [...graph.entryPoints, ...steps.slice(0, 1)];
  for (let i = 1; i < steps.length; i++) {
    const to = steps[i];
    const existing = links.get(to);
    const from = steps[i - 1];
    edges.push(existing ? { ...existing, from } : { kind: 'ordered', trigger: 'Load next', from, to });
  }
  const next: ContextGraph = { entryPoints, edges };
  if (graph.effects) {
    const retained = new Set([...entryPoints, ...edges.flatMap((edge) => [edge.from, edge.to])]);
    const effects = Object.fromEntries(Object.entries(graph.effects).filter(([id]) => retained.has(id)));
    if (Object.keys(effects).length) next.effects = effects;
  }
  return next;
}

export function effectScope(effect: FileEffect) {
  if (effect.disabled) return 'Disabled';
  if (isHostEffect(effect.kind)) return 'Host';
  return effect.agent ? 'Delegated' : 'Parent';
}

export function saveEffect(graph: ContextGraph, steps: string[], effect: FileEffect, id?: string): ContextGraph {
  const key = id ?? 'effect:' + crypto.randomUUID();
  const next = id ? graph : replaceSequence(graph, steps, [...steps, key]);
  return { ...next, effects: { ...next.effects, [key]: effect } };
}
