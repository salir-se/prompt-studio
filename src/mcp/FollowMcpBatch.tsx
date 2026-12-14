import { useInitialLink, useLinkParam } from '../hooks/studio-links';
import { Button } from '@prompt-studio/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@prompt-studio/ui/dialog';
import { useState } from 'react';
import type { LinkedProjectTool, ProjectTool } from '../prompt-repo/project-definitions';
import type { useMcpCatalog } from './use-mcp-catalog';

export interface FollowBatchProps {
  conflicts: readonly ProjectTool[];
  catalog: ReturnType<typeof useMcpCatalog>;
  disabled: boolean;
  error: string | null;
  onFollow: (links: readonly LinkedProjectTool[]) => Promise<boolean>;
}

export function FollowMcpBatch({ conflicts, catalog, disabled, error, onFollow }: FollowBatchProps) {
  const [open, setOpen] = useState(useInitialLink('followBatch') === 'open' && !disabled);
  useLinkParam('followBatch', open ? 'open' : undefined);
  const rows = conflicts.map(({ name }) => ({
    name,
    sources: (catalog.byName.get(name) ?? []).map(({ server, tool }) => ({
      key: JSON.stringify([server.id, tool.name]),
      label: `${server.name} / ${tool.name}`,
      link: { name, mcp: { serverId: server.id, toolName: tool.name } },
      tool,
    })),
  }));
  function uniqueSelection(previous = new Map<string, string>()) {
    const next = new Map(previous);
    for (const { name, sources } of rows) if (sources.length === 1) next.set(name, sources[0].key);
    return next;
  }
  const [selection, setSelection] = useState(() => (open ? uniqueSelection() : new Map<string, string>()));
  function change(name: string, key: string) {
    const next = new Map(selection);
    if (key) next.set(name, key);
    else next.delete(name);
    setSelection(next);
  }
  // Match by server ID and raw tool name even if discovery reorders the catalog.
  const selected = rows.map((row) => ({ ...row, source: row.sources.find((s) => s.key === selection.get(row.name)) }));
  const links = selected.flatMap(({ source }) => (source ? [source.link] : []));
  const locked = disabled || catalog.loading;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (disabled) return;
        if (next) setSelection(uniqueSelection());
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" className="justify-self-start" disabled={locked}>
          Follow MCP in bulk
        </Button>
      </DialogTrigger>
      <DialogContent nativeScroll showCloseButton={!disabled} className="studio flex min-h-0 flex-col sm:max-w-xl">
        <DialogTitle>Follow MCP in bulk</DialogTitle>
        <DialogDescription>
          Selected tools will use the server’s description and schema after each discovery. This replaces their local
          definitions. Prompt names and run settings stay unchanged.
        </DialogDescription>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="mr-auto" role="status">
            {links.length} of {rows.length} selected
          </span>
          {rows.some((row) => row.sources.length === 1) && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={locked}
              onClick={() => setSelection(uniqueSelection(selection))}
            >
              Select all
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={locked || !links.length}
            onClick={() => setSelection(new Map())}
          >
            Clear selection
          </Button>
        </div>
        {rows.some((row) => row.sources.length > 1) && (
          <p className="text-xs text-muted-foreground">
            Tools with multiple matches stay local until you choose a source.
          </p>
        )}
        <div className="min-h-0 divide-y overflow-y-auto rounded-lg border">
          {selected.map(({ name, sources, source }) => (
            <div key={name} className="min-w-0 space-y-1 px-3 py-2 text-sm">
              {sources.length === 1 ? (
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 shrink-0"
                    aria-label={`Follow ${name}`}
                    checked={!!source}
                    disabled={locked}
                    onChange={(event) => change(name, event.target.checked ? sources[0].key : '')}
                  />
                  <span className="min-w-0 break-all">
                    <strong className="font-mono">{name}</strong>
                    <span className="block text-xs text-muted-foreground">{sources[0].label}</span>
                  </span>
                </label>
              ) : (
                <>
                  <strong className="break-all font-mono">{name}</strong>
                  <select
                    className="w-full rounded-md border bg-background p-2"
                    aria-label={`Source for ${name}`}
                    disabled={locked}
                    value={source?.key ?? ''}
                    onChange={(event) => change(name, event.target.value)}
                  >
                    <option value="">Keep local</option>
                    {sources.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                        {sources.some((other) => other.key !== s.key && other.label === s.label) &&
                          ` · ${s.link.mcp.serverId}`}
                      </option>
                    ))}
                  </select>
                </>
              )}
              {source && (
                <details className="ml-7 text-xs text-muted-foreground">
                  <summary className="cursor-pointer">Preview definition</summary>
                  <p className="my-2 break-words">{source.tool.description}</p>
                  <pre className="whitespace-pre-wrap break-all">
                    {JSON.stringify(source.tool.inputSchema, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          ))}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={disabled} onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={locked || !links.length}
            onClick={async () => {
              if (await onFollow(links)) setOpen(false);
            }}
          >
            Follow {links.length} {links.length === 1 ? 'tool' : 'tools'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
