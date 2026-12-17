import { Workflow } from '@prompt-studio/ui/icons';
import type { CatalogRoot } from '../catalog/root-catalog';
import { contextMap } from '../prompt-repo/context-graph';
import type { ContextGraph } from '../prompt-repo/project-definitions';
import type { PromptDocument } from '../prompt-repo/prompt-repo-client';

const labels = {
  ordered: 'Then',
  conditional: 'If triggered',
  delegated: 'Delegate',
  wake: 'Wake',
  peer: 'Peer',
  'host-only': 'Host only',
};

export function ContextExplorer({
  graph,
  catalog,
  documents,
  selectedId,
  onSelect,
}: {
  graph: ContextGraph;
  catalog: readonly CatalogRoot[];
  documents: readonly PromptDocument[];
  selectedId: string | null;
  onSelect: (root: CatalogRoot) => void;
}) {
  const { entries, outgoing, paths, issues } = contextMap(graph, documents);
  const roots = new Map(catalog.map((root) => [root.id, root]));
  function link(id: string) {
    const root = roots.get(id);
    const path = paths.get(id);
    const basename = path ? path.lastIndexOf('/') + 1 : 0;
    return (
      <button
        type="button"
        disabled={!root || root.loadability === 'external' || root.loadability === 'inline'}
        aria-current={selectedId === id ? 'page' : undefined}
        onClick={() => root && onSelect(root)}
        className="block w-full rounded-md px-1.5 py-1 text-left hover:bg-muted aria-current:bg-muted disabled:opacity-70"
      >
        <span className="block text-sm font-medium">{root?.title ?? id}</span>
        <span className="block font-mono text-[11px] text-muted-foreground">
          {path ? (
            <>
              {path.slice(0, basename)}
              <wbr />
              {path.slice(basename)}
            </>
          ) : (
            'Missing document'
          )}
        </span>
      </button>
    );
  }
  return (
    <details className="border-b px-4 py-3 text-xs [overflow-wrap:anywhere]">
      <summary className="cursor-pointer font-medium">
        <Workflow aria-hidden="true" className="mx-1 inline size-4" /> Context graph
        {issues.length > 0 && (
          <span className="ml-1">
            ({issues.length} {issues.length === 1 ? 'warning' : 'warnings'})
          </span>
        )}
      </summary>
      <p className="my-3 text-muted-foreground">Declared in project.json. Actual runs may differ.</p>
      {issues.length > 0 && (
        <ul aria-label="Context warnings" className="mb-3 space-y-2 rounded-md border p-2">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      <ul className="space-y-4" aria-label="Context relationships">
        {[...outgoing].map(([id, edges]) => (
          <li key={id}>
            {entries.has(id) && (
              <span className="px-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Entry point
              </span>
            )}
            {link(id)}
            {!!edges.length && (
              <ul className="ml-2 border-l border-current/30" aria-label={`Relationships from ${id}`}>
                {edges.map((edge, index) => (
                  <li
                    key={index}
                    className="relative pt-3 pl-3 before:absolute before:top-5 before:left-0 before:w-3 before:border-t before:border-current/30"
                  >
                    <div className="pl-1.5 font-medium">
                      {labels[edge.kind]} ·{' '}
                      {edge.kind === 'host-only'
                        ? 'Outside model'
                        : (edge.session ?? (edge.kind === 'delegated' ? 'fresh' : 'same')) === 'fresh'
                          ? 'New session'
                          : 'Same session'}
                    </div>
                    {link(edge.to)}
                    <p className="px-1.5">{edge.trigger}</p>
                    <p className="mt-1 px-1.5 text-muted-foreground">
                      Source · {edge.source ?? '.prompt-studio/project.json'}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
