import { Button } from '@prompt-studio/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@prompt-studio/ui/dialog';
import { Workflow, X } from '@prompt-studio/ui/icons';
import { useState } from 'react';
import { useLinkGuard, useLinkParam, useLinkPending } from '../hooks/studio-links';
import type { CatalogRoot } from '../catalog/root-catalog';
import {
  effectScope,
  saveEffect,
  canEditSequence,
  isSimpleLink,
  contextFiles,
  contextMap,
  loadingSequences,
  replaceSequence,
} from '../prompt-repo/context-graph';
import { EffectCard, EffectDialog, useVerifiedSources } from './ContextEffects';
import type { ContextGraph, ProjectDefinitions } from '../prompt-repo/project-definitions';
import { claudeCandidates, claudeSource, suggestClaudeGraph } from '../prompt-repo/claude-context';
import { studioJson, type WorkspaceProject } from '../prompt-repo/prompt-repo-client';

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
  const suggested = edge.source === claudeSource;
  const session = edge.session ?? (edge.kind === 'delegated' ? 'fresh' : 'same');
  return (
    <div className="space-y-0.5 text-xs [overflow-wrap:anywhere]">
      <strong>
        {suggested && edge.kind === 'conditional' ? 'On demand' : labels[edge.kind]} ·{' '}
        {edge.kind === 'host-only' ? 'Outside model' : session === 'fresh' ? 'New session' : 'Same session'}
      </strong>
      <p>{edge.trigger}</p>
      {suggested ? (
        <span className="sr-only">{claudeSource}</span>
      ) : (
        <p className="text-muted-foreground">Source · {edge.source ?? '.prompt-studio/project.json'}</p>
      )}
    </div>
  );
}

interface ContextProps {
  project: WorkspaceProject;
  catalog: readonly CatalogRoot[];
  selectedId: string | null;
  onSelect: (root: CatalogRoot) => void;
  opener?: HTMLButtonElement;
  link?: URLSearchParams;
  startupFiles?: ReadonlySet<string>;
  onStartup?: (path?: string) => void;
  onClose: () => void;
  onSave: (definitions: ProjectDefinitions) => Promise<void>;
}

const emptyGraph: ContextGraph = { entryPoints: [], edges: [] };

export function ContextExplorer({
  project,
  catalog,
  selectedId,
  onSelect,
  onSave,
  opener,
  link,
  startupFiles,
  onStartup,
  onClose,
}: ContextProps) {
  const current = project.definitions.contextGraph ?? emptyGraph;
  const [initial] = useState(current);
  const [graph, setGraph] = useState(initial);
  const [editing, setEditing] = useState<{ steps: string[]; id?: string }>();
  // Sequence headers can contain file paths. Publish only their position in the saved plan.
  const [focus, setFocus] = useState(() => {
    const position = Number(link?.get('sequence'));
    if (Number.isSafeInteger(position) && position > 0) return loadingSequences(initial)[position - 1]?.[0];
  });
  const [scope, setScope] = useState(link?.get('effects') ?? 'All');
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [beforeSuggestions, setBeforeSuggestions] = useState<ContextGraph>();
  const busy = saving || suggesting;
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
  const focused = sequences.find(([first]) => first === focus);
  function showSequence(id?: string) {
    setFocus(id);
    setScope('All');
  }
  const used = new Set([...graph.entryPoints, ...graph.edges.flatMap((edge) => [edge.from, edge.to])]);
  const localFiles = new Set([...(project.files ?? []), ...project.documents.map((doc) => doc.path)]);
  const effects = graph.effects ?? {};
  const effectPaths = new Set(Object.values(effects).map((effect) => effect.path));
  const verified = useVerifiedSources(project, effectPaths);
  const visibleIds = focused
    ? [...focused, ...focused.flatMap((id) => (outgoing.get(id) ?? []).map((edge) => edge.to))]
    : [...sequences.flat(), ...used];
  const effectIds = [...new Set(visibleIds)].filter((id) => Object.hasOwn(effects, id));
  const filtered = effectIds.filter((id) => effectScope(effects[id]) === scope);
  const showingEffects = filtered.length > 0;
  useLinkGuard(dirty || busy || !!editing);
  useLinkPending(dirty || busy || !!editing);
  useLinkParam('sequence', focused ? String(sequences.indexOf(focused) + 1) : undefined);
  useLinkParam('effects', showingEffects ? scope : undefined);
  const available = files.filter((item) => !used.has(item.id));
  const candidates = claudeCandidates(
    files.filter((file) => !effectPaths.has(file.path)),
    used,
  );
  const title = (id: string) => {
    if (Object.hasOwn(effects, id)) return effects[id].path + ' · ' + effects[id].kind + ' · ' + effects[id].trigger;
    const path = paths.get(id)?.split('/');
    return roots.get(id)?.title ?? (path?.at(-1) === 'SKILL.md' ? path.at(-2) : path?.at(-1)) ?? id;
  };
  async function suggest(steps: string[]) {
    setSuggesting(true);
    setError('');
    try {
      const proposed = await suggestClaudeGraph(graph, steps, candidates, async (path) => {
        const query = new URLSearchParams({ projectId: project.projectId, revision: String(project.revision), path });
        const file = await studioJson<{ text: string }>('/__studio/prompt-repo/file?' + query);
        return file.text;
      });
      setBeforeSuggestions(graph);
      setGraph(proposed);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not suggest a sequence.');
    } finally {
      setSuggesting(false);
    }
  }
  function helper(steps: string[]) {
    if (!candidates.length || beforeSuggestions) return null;
    if (!steps.length && !candidates.some((item) => item.kind === 'startup' || item.kind === 'rule')) return null;
    return (
      <Button variant="outline" type="button" disabled={busy} onClick={() => void suggest(steps)}>
        {suggesting ? 'Checking rules…' : 'Suggest from Claude Code files'}
      </Button>
    );
  }
  function change(previous: string[], steps: string[]) {
    setBeforeSuggestions(undefined);
    if (focused && (previous[0] === focused[0] || !previous.length)) showSequence(steps[0]);
    setGraph(replaceSequence(graph, previous, steps));
    setError('');
  }
  async function save() {
    if (!dirty || busy) return;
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
        disabled={busy}
        className="min-w-0 max-w-full cursor-pointer truncate rounded-lg border border-dashed border-current/40 bg-card px-3 py-2 text-sm font-medium disabled:opacity-60"
        onChange={(event) => {
          if (event.target.value === ':effect') setEditing({ steps });
          else change(steps, [...steps, event.target.value]);
        }}
      >
        <option value="" disabled>
          {'+ ' + label}
        </option>
        <option value=":effect">File effect…</option>
        {available.map(({ id, path }) => (
          <option key={id} value={id}>
            {title(id)} · {path}
          </option>
        ))}
      </select>
    );
  }
  function file(id: string) {
    if (Object.hasOwn(effects, id)) {
      const effect = effects[id];
      return (
        <EffectCard
          effect={effect}
          availability={
            verified.has(effect.path)
              ? 'Verified in checkout'
              : localFiles.has(effect.path)
                ? 'In local copy'
                : undefined
          }
          disabled={busy}
          onEdit={() => setEditing({ steps: [], id })}
        />
      );
    }
    const root = roots.get(id);
    const path = paths.get(id);
    const sources = project.definitions.documentSources;
    const source = sources && Object.hasOwn(sources, id) && sources[id].length === 1 ? sources[id][0] : undefined;
    const canPreview = !root && !!path && startupFiles?.has(path) && !!onStartup;
    return (
      <button
        type="button"
        className="min-w-0 flex-1 text-left enabled:hover:underline disabled:cursor-default"
        aria-current={selectedId === id ? 'page' : undefined}
        disabled={busy || (!root && !canPreview) || root?.loadability === 'inline' || root?.loadability === 'external'}
        onClick={() => {
          if (root && close()) onSelect(root);
          else if (canPreview && close()) onStartup(path);
        }}
      >
        <span className="block truncate text-sm font-semibold" title={title(id)}>
          {title(id)}
        </span>
        <span className="block font-mono text-[11px] text-muted-foreground [overflow-wrap:anywhere]">
          {path ?? 'Missing document'}
        </span>
        {source && source !== path && (
          <span className="block text-[11px] text-muted-foreground [overflow-wrap:anywhere]">
            Source · <span className="font-mono">{source}</span>
          </span>
        )}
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
          if (opener?.isConnected) {
            event.preventDefault();
            opener.focus();
          }
        }}
        className="studio flex h-[82dvh] flex-col gap-0 overflow-y-auto p-0 sm:w-[min(60rem,94vw)] sm:max-w-none sm:p-0"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-card py-4 pr-14 pl-5">
          <div className="min-w-0">
            <DialogTitle>Context graph</DialogTitle>
            <DialogDescription className="mt-1 text-xs [overflow-wrap:anywhere]">
              Loading plan · {project.name}
            </DialogDescription>
          </div>
          <div className={'flex min-w-0 max-w-full items-center gap-2' + (onStartup ? ' flex-wrap' : '')}>
            {onStartup && (
              <Button variant="outline" type="button" disabled={dirty || busy} onClick={() => onStartup()}>
                Claude Code startup
              </Button>
            )}
            {!showingEffects && sequences.length > 0 && picker([], 'Add entry point')}
            <Button type="button" disabled={!dirty || busy || !!issues.length} onClick={() => void save()}>
              {saving ? 'Saving…' : 'Save sequence'}
            </Button>
          </div>
        </header>
        <details className="max-h-[30%] shrink-0 overflow-auto border-b bg-card px-5 py-2 text-xs">
          <summary className="cursor-pointer font-medium">
            How steps and branches work
            <span className="ml-2 font-normal text-muted-foreground">
              You design the order. Save updates Studio’s working copy only.
            </span>
          </summary>
          <div className="mt-2 max-w-prose space-y-2 leading-relaxed text-muted-foreground">
            <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[auto_1fr]">
              <dt className="font-semibold text-foreground">Entry point</dt>
              <dd>
                Start a separate sequence, such as a new session. Use Add entry point for another independent start.
              </dd>
              <dt className="font-semibold text-foreground">Step</dt>
              <dd>Use Add step when a file always comes next, such as a policy loaded after the main prompt.</dd>
              <dt className="font-semibold text-foreground">Branch</dt>
              <dd>
                Follow a link from an existing step, for example when someone invokes a skill or delegates a review.
                Review suggested branches or define custom links in <code>.prompt-studio/project.json</code>. Studio
                displays triggers without running them.
              </dd>
            </dl>
            <p>
              Build the plan yourself or review suggestions from Claude Code files in this project. Studio uses file
              paths and rule settings to suggest steps. It doesn’t record a running session.
            </p>
            <p>
              Save sequence updates <code>.prompt-studio/project.json</code> in the working copy. Your original files
              and Claude Code’s behavior stay unchanged.
            </p>
          </div>
        </details>
        {editing && (
          <EffectDialog
            project={project}
            initial={editing.id ? effects[editing.id] : undefined}
            onClose={() => setEditing(undefined)}
            onSave={(effect) => {
              setBeforeSuggestions(undefined);
              const next = saveEffect(graph, editing.steps, effect, editing.id);
              if (focused && !editing.id && !editing.steps.length) showSequence(next.entryPoints.at(-1));
              setGraph(next);
              setEditing(undefined);
              setScope('All');
              setError('');
            }}
          />
        )}
        {sequences.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-card px-4 py-2 text-xs">
            <div className="flex rounded-lg bg-muted p-1" role="group" aria-label="Sequence view">
              <button
                type="button"
                aria-pressed={!focused}
                className="rounded-md px-3 py-1.5 font-medium aria-pressed:bg-card aria-pressed:shadow-sm"
                onClick={() => showSequence()}
              >
                Overview
              </button>
              <button
                type="button"
                aria-pressed={!!focused}
                className="rounded-md px-3 py-1.5 font-medium aria-pressed:bg-card aria-pressed:shadow-sm"
                onClick={() =>
                  showSequence(
                    focused?.[0] ??
                      sequences.find((steps) => selectedId && steps.includes(selectedId))?.[0] ??
                      sequences[0][0],
                  )
                }
              >
                Focus
              </button>
            </div>
            <select
              className="min-w-0 max-w-full flex-1 basis-36 cursor-pointer truncate rounded-lg border bg-card px-2 py-1.5 sm:max-w-sm"
              aria-label="Focus on sequence"
              value={focused?.[0] ?? ''}
              onChange={(event) => showSequence(event.target.value)}
            >
              <option value="" disabled>
                Choose a sequence ({sequences.length})
              </option>
              {sequences.map(([id], index) => (
                <option key={id} value={id}>
                  {index + 1}. {title(id)}
                  {!Object.hasOwn(effects, id) && paths.has(id) ? ' · ' + paths.get(id) : ''}
                </option>
              ))}
            </select>
          </div>
        )}
        {effectIds.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-1 border-b bg-card px-4 py-2 text-xs"
            role="group"
            aria-label="Filter file effects"
          >
            <span className="mr-2 text-muted-foreground">File effects</span>
            {['All', 'Host', 'Parent', 'Delegated', 'Disabled'].map((label) => {
              const count =
                label === 'All'
                  ? effectIds.length
                  : effectIds.filter((id) => effectScope(effects[id]) === label).length;
              return (
                <button
                  type="button"
                  className="rounded-full border px-2.5 py-1 hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground disabled:opacity-50"
                  key={label}
                  disabled={!count}
                  aria-pressed={(showingEffects ? scope : 'All') === label}
                  onClick={() => setScope(label)}
                >
                  {label} · {count}
                </button>
              );
            })}
          </div>
        )}
        {beforeSuggestions && (
          <div className="flex items-center justify-between gap-2 border-b bg-card px-5 py-2 text-xs" role="status">
            Review the suggested Claude Code sequence and triggers before saving.
            <button
              type="button"
              className="shrink-0 underline"
              disabled={busy}
              onClick={() => {
                setScope('All');
                setGraph(beforeSuggestions);
                setBeforeSuggestions(undefined);
              }}
            >
              Undo suggestions
            </button>
          </div>
        )}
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
          key={focused?.[0]}
          className="min-h-40 flex-1 overflow-auto bg-muted/25 p-4 sm:p-8"
          style={{
            backgroundImage: 'radial-gradient(var(--studio-grid) 1px, transparent 1px)',
            backgroundSize: '16px 16px',
          }}
        >
          {showingEffects && (
            <ol aria-label={scope + ' file effects'} className="mx-auto grid max-w-sm gap-3">
              {filtered.map((id) => (
                <li key={id} className="flex rounded-xl border bg-card p-4 shadow-sm">
                  {file(id)}
                </li>
              ))}
            </ol>
          )}
          {!sequences.length && (
            <div className="flex min-h-full flex-col items-center justify-center gap-4 text-center">
              <Workflow className="size-9 text-muted-foreground" />
              <h3 className="font-semibold">Choose the first step</h3>
              <p className="max-w-sm text-sm text-muted-foreground">
                Studio doesn’t record Claude Code sessions. Start with a file you expect to load first.
              </p>
              {picker([], 'Add first step')}
              {helper([])}
            </div>
          )}
          <div className="mx-auto flex w-fit max-w-full flex-wrap items-start justify-center gap-8">
            {(showingEffects ? [] : focused ? [focused] : sequences).map((steps) => {
              const isEntry = entries.has(steps[0]);
              const editable = canEditSequence(graph, steps);
              const incomingLinks = graph.edges.filter((edge) => edge.to === steps[0]);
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
                    {isEntry
                      ? beforeSuggestions && !initial.entryPoints.length
                        ? 'Startup'
                        : 'Entry point · Independent start'
                      : 'Branch'}
                  </div>
                  {incomingLinks.length > 0 ? (
                    <ul aria-label={'Incoming links to ' + title(steps[0])} className="mb-2 grid gap-1">
                      {incomingLinks.map((edge, index) => (
                        <li key={index} className="rounded-lg border border-dashed bg-card px-3 py-2 text-xs">
                          <p className="mb-1 text-muted-foreground [overflow-wrap:anywhere]">From {title(edge.from)}</p>
                          <Relationship edge={edge} />
                        </li>
                      ))}
                    </ul>
                  ) : !isEntry ? (
                    <p className="mb-2 text-center text-xs text-muted-foreground">No incoming link defined</p>
                  ) : null}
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
                                      disabled={busy || !steps[index + delta]}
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
                                    disabled={busy}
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
                                    <div className="flex justify-between gap-2">
                                      <Relationship edge={edge} />
                                      {edge.source === claudeSource && !outgoing.has(edge.to) && (
                                        <button
                                          type="button"
                                          className="grid size-7 shrink-0 place-items-center rounded hover:bg-muted"
                                          aria-label={'Remove ' + title(edge.to) + ' branch'}
                                          disabled={busy}
                                          onClick={() => {
                                            setBeforeSuggestions(undefined);
                                            setGraph({
                                              ...graph,
                                              edges: graph.edges.filter((item) => item !== edge),
                                            });
                                          }}
                                        >
                                          <X className="size-4" />
                                        </button>
                                      )}
                                    </div>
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
                  {editable && (
                    <div className="flex flex-col items-center">
                      <span aria-hidden="true" className="h-6 border-l border-foreground/50" />
                      {picker(steps, 'Add step')}
                      <div className="mt-2">{helper(steps)}</div>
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
