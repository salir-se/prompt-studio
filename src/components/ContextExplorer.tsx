import { Button } from '@prompt-studio/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@prompt-studio/ui/dialog';
import { Workflow, X } from '@prompt-studio/ui/icons';
import { useState } from 'react';
import type { CatalogRoot } from '../catalog/root-catalog';
import {
  canEditSequence,
  isSimpleLink,
  contextFiles,
  contextMap,
  loadingSequences,
  replaceSequence,
} from '../prompt-repo/context-graph';
import type { ContextGraph, ProjectDefinitions } from '../prompt-repo/project-definitions';
import type { WorkspaceProject } from '../prompt-repo/prompt-repo-client';

const labels = {
  ordered: 'Then',
  conditional: 'If triggered',
  delegated: 'Delegate',
  wake: 'Wake',
  peer: 'Peer',
  'host-only': 'Host only',
};

type Edge = ContextGraph['edges'][number];
function Relationship({ edge }: { edge: Edge }) {
  const session = edge.session ?? (edge.kind === 'delegated' ? 'fresh' : 'same');
  return (
    <div className="space-y-0.5 text-xs [overflow-wrap:anywhere]">
      <strong>
        {labels[edge.kind]} ·{' '}
        {edge.kind === 'host-only' ? 'Outside model' : session === 'fresh' ? 'New session' : 'Same session'}
      </strong>
      <p>{edge.trigger}</p>
      <p className="text-muted-foreground">Source · {edge.source ?? '.prompt-studio/project.json'}</p>
    </div>
  );
}

interface ContextProps {
  project: WorkspaceProject;
  catalog: readonly CatalogRoot[];
  selectedId: string | null;
  onSelect: (root: CatalogRoot) => void;
  opener: HTMLButtonElement;
  onClose: () => void;
  onSave: (definitions: ProjectDefinitions) => Promise<void>;
}

const emptyGraph: ContextGraph = { entryPoints: [], edges: [] };

export function ContextExplorer({ project, catalog, selectedId, onSelect, onSave, opener, onClose }: ContextProps) {
  const current = project.definitions.contextGraph ?? emptyGraph;
  const [initial] = useState(current);
  const [graph, setGraph] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dirty = JSON.stringify(graph) !== JSON.stringify(initial);

  function close() {
    if (saving || (dirty && !window.confirm('Discard changes to the loading sequence?'))) return false;
    onClose();
    return true;
  }
  const roots = new Map(catalog.map((root) => [root.id, root]));
  const files = contextFiles(project.documents, project.files);
  const { entries, paths, outgoing, issues } = contextMap(graph, files);
  const sequences = loadingSequences(graph);
  const used = new Set([...graph.entryPoints, ...graph.edges.flatMap((edge) => [edge.from, edge.to])]);
  const available = files.filter((item) => !used.has(item.id));
  const title = (id: string) => roots.get(id)?.title ?? paths.get(id)?.split('/').pop() ?? id;
  function change(previous: string[], steps: string[]) {
    setGraph(replaceSequence(graph, previous, steps));
    setError('');
  }
  async function save() {
    if (!dirty || saving) return;
    if (JSON.stringify(initial) !== JSON.stringify(current)) {
      setError('The project graph changed. Reopen it before saving.');
      return;
    }
    setSaving(true);
    try {
      const definitions = { ...project.definitions };
      if (graph.entryPoints.length) definitions.contextGraph = graph;
      else if (graph.edges.length) throw new Error('Choose an entry point for the remaining branches.');
      else delete definitions.contextGraph;
      await onSave(definitions);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this sequence.');
    } finally {
      setSaving(false);
    }
  }
  function picker(steps: string[], label: string) {
    return (
      <select
        value=""
        aria-label={label}
        disabled={!available.length || saving}
        className="max-w-full cursor-pointer rounded-lg border border-dashed border-current/40 bg-card px-3 py-2 text-sm font-medium disabled:opacity-60"
        onChange={(event) => change(steps, [...steps, event.target.value])}
      >
        <option value="" disabled>
          {available.length ? '+ ' + label : 'All files added'}
        </option>
        {available.map(({ id, path }) => (
          <option key={id} value={id}>
            {title(id)} · {path}
          </option>
        ))}
      </select>
    );
  }
  function file(id: string) {
    const root = roots.get(id);
    return (
      <button
        type="button"
        className="min-w-0 flex-1 text-left enabled:hover:underline disabled:cursor-default"
        aria-current={selectedId === id ? 'page' : undefined}
        disabled={!root || saving || root.loadability === 'inline' || root.loadability === 'external'}
        onClick={() => {
          if (root && close()) onSelect(root);
        }}
      >
        <span className="block truncate text-sm font-semibold" title={title(id)}>
          {title(id)}
        </span>
        <span className="block font-mono text-[11px] text-muted-foreground [overflow-wrap:anywhere]">
          {paths.get(id) ?? 'Missing document'}
        </span>
      </button>
    );
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        nativeScroll
        onCloseAutoFocus={(event) => {
          if (opener.isConnected) {
            event.preventDefault();
            opener.focus();
          }
        }}
        className="studio flex h-[82dvh] flex-col gap-0 overflow-hidden p-0 sm:w-[min(60rem,94vw)] sm:max-w-none sm:p-0"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-card py-4 pr-14 pl-5">
          <div>
            <DialogTitle>Context graph</DialogTitle>
            <DialogDescription className="mt-1 text-xs [overflow-wrap:anywhere]">
              Loading sequence · {project.name}
            </DialogDescription>
          </div>
          <div className="flex max-w-full flex-wrap gap-2">
            {sequences.length > 0 && available.length > 0 && picker([], 'Add entry point')}
            <Button type="button" disabled={!dirty || saving || !!issues.length} onClick={() => void save()}>
              {saving ? 'Saving…' : 'Save sequence'}
            </Button>
          </div>
        </header>
        {error && (
          <p role="alert" className="p-3 text-sm text-destructive">
            {error}
          </p>
        )}
        {!!issues.length && (
          <ul aria-label="Context warnings" className="max-h-24 overflow-auto border-b p-3 text-xs">
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        )}
        <div
          className="min-h-0 flex-1 overflow-auto bg-muted/25 p-4 sm:p-8"
          style={{
            backgroundImage: 'radial-gradient(var(--studio-grid) 1px, transparent 1px)',
            backgroundSize: '16px 16px',
          }}
        >
          {!sequences.length && (
            <div className="flex min-h-full flex-col items-center justify-center gap-4 text-center">
              <Workflow className="size-9 text-muted-foreground" />
              <h3 className="font-semibold">
                {available.length
                  ? 'Choose the first instruction to load'
                  : 'Add a prompt, skill or Markdown file to get started'}
              </h3>
              {available.length > 0 && picker([], 'Add first step')}
            </div>
          )}
          <div className="mx-auto flex w-fit max-w-full flex-wrap items-start justify-center gap-8">
            {sequences.map((steps) => {
              const isEntry = entries.has(steps[0]);
              const editable = canEditSequence(graph, steps);
              const move = (index: number, delta: number) => {
                const copy = [...steps];
                copy.splice(index + delta, 0, ...copy.splice(index, 1));
                change(steps, copy);
              };
              return (
                <section
                  key={steps[0]}
                  className="w-[22rem] max-w-full min-w-0"
                  aria-label={'Sequence from ' + title(steps[0])}
                >
                  <div className="mx-auto mb-2 w-fit rounded-full border bg-card px-3 py-1 text-[11px] font-medium">
                    {isEntry ? 'Entry point' : 'Branch'}
                  </div>
                  {isEntry && !editable && (
                    <p className="mb-2 text-center text-xs text-muted-foreground">
                      Edit custom ordering in project.json
                    </p>
                  )}
                  <ol>
                    {steps.map((id, index) => {
                      const edges = outgoing.get(id) ?? [];
                      const branches = edges.filter((edge) => edge.kind !== 'ordered' || edge.to !== steps[index + 1]);
                      const incoming =
                        index &&
                        graph.edges.find(
                          (edge) => edge.kind === 'ordered' && edge.from === steps[index - 1] && edge.to === id,
                        );
                      const pinned = graph.edges.some(
                        (edge) => edge.kind !== 'ordered' && (edge.from === id || edge.to === id),
                      );
                      return (
                        <li key={id}>
                          {index > 0 && (
                            <div className="relative flex min-h-9 items-center justify-center py-2 before:absolute before:inset-y-0 before:border-l before:border-foreground/50">
                              {incoming && !isSimpleLink(incoming) && (
                                <div className="relative my-1 rounded bg-background px-2 py-1 text-center">
                                  <Relationship edge={incoming} />
                                </div>
                              )}
                              <span className="absolute -bottom-1 text-sm" aria-hidden="true">
                                ▾
                              </span>
                            </div>
                          )}
                          <div className="relative flex items-center gap-3 rounded-xl border bg-card p-3 shadow-sm">
                            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary font-mono text-xs text-primary-foreground">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            {file(id)}
                            {editable && (
                              <div className="flex items-center">
                                {([-1, 1] as const).map((delta) => {
                                  const label = 'Move ' + title(id) + (delta < 0 ? ' earlier' : ' later');
                                  return (
                                    <button
                                      type="button"
                                      key={delta}
                                      aria-label={label}
                                      title={label}
                                      disabled={saving || !steps[index + delta]}
                                      onClick={() => move(index, delta)}
                                      className="size-9 rounded hover:bg-muted sm:size-7 disabled:opacity-25"
                                    >
                                      {delta < 0 ? '↑' : '↓'}
                                    </button>
                                  );
                                })}
                                {!pinned && (
                                  <button
                                    type="button"
                                    aria-label={'Remove ' + title(id) + ' from sequence'}
                                    title="Remove from sequence"
                                    disabled={saving}
                                    onClick={() =>
                                      change(
                                        steps,
                                        steps.filter((item) => item !== id),
                                      )
                                    }
                                    className="grid size-9 place-items-center rounded text-muted-foreground hover:bg-muted sm:size-7"
                                  >
                                    <X className="size-4" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                          {!!branches.length && (
                            <ul aria-label={'Relationships from ' + id} className="ml-7 border-l border-foreground/40">
                              {branches.map((edge, i) => (
                                <li
                                  className="relative pt-3 pl-5 before:absolute before:top-8 before:left-0 before:w-5 before:border-t before:border-foreground/40"
                                  key={i}
                                >
                                  <div className="grid gap-2 rounded-lg border border-dashed bg-card p-3">
                                    <Relationship edge={edge} />
                                    {file(edge.to)}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                  {editable && available.length > 0 && (
                    <div className="flex flex-col items-center">
                      <span aria-hidden="true" className="h-6 border-l border-foreground/50" />
                      {picker(steps, 'Add step')}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
