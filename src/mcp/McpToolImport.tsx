import { useInitialLink, useLinkParam, useLinkPending } from '../hooks/studio-links';
import { Button } from '@prompt-studio/ui/button';
import { Input } from '@prompt-studio/ui/input';
import { Label } from '@prompt-studio/ui/label';
import { useState } from 'react';
import type { LocalProjectTool, ProjectTool } from '../prompt-repo/project-definitions';
import { useShortcutEducation } from '../shortcuts/shortcut-context';
import { FollowMcpBatch, type FollowBatchProps } from './FollowMcpBatch';
import { mcpToolName } from './mcp-tool-name';
import type { useMcpCatalog } from './use-mcp-catalog';

interface ImportProps {
  catalog: ReturnType<typeof useMcpCatalog>;
  projectTools: readonly ProjectTool[];
  onChoose: (tool: LocalProjectTool) => boolean;
  disabled: boolean;
  batch?: Pick<FollowBatchProps, 'onFollow' | 'disabled' | 'error'>;
}

export function McpToolImport({ catalog, projectTools, onChoose, disabled, batch }: ImportProps) {
  const education = useShortcutEducation();
  const [open, setOpen] = useState(useInitialLink('mcpBrowser') === 'open');
  useLinkParam('mcpBrowser', open ? 'open' : undefined);
  useLinkPending(catalog.loading);
  const [query, setQuery] = useState('');
  const { servers, byName, loading, error, refresh } = catalog;
  const projectNames = new Set(projectTools.map((tool) => tool.name));
  const conflicts = projectTools.filter((tool) => !('mcp' in tool) && byName.has(tool.name));
  const matches = open
    ? servers
        .flatMap((server) => server.tools.map((tool) => ({ server, tool })))
        .filter(({ server, tool }) =>
          `${server.name} ${tool.name} ${mcpToolName(tool.name)} ${tool.description}`
            .toLowerCase()
            .includes(query.toLowerCase()),
        )
    : [];
  return (
    <section aria-label="Import MCP tool" className="grid min-w-0 gap-3 rounded-xl border bg-muted/20 p-4">
      {conflicts.length > 0 && (
        <p role="status" className="text-sm text-amber-800 dark:text-amber-300">
          <strong>
            {conflicts.length} tool name conflict{conflicts.length === 1 ? '' : 's'} with MCP
          </strong>
          <span className="block text-xs">
            Choose “Follow MCP” on a project tool to link it, or import a copy under a different name to keep both.
          </span>
        </p>
      )}
      {batch && conflicts.length > 1 && <FollowMcpBatch {...batch} catalog={catalog} conflicts={conflicts} />}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={loading || disabled}
          onClick={() => {
            setOpen(true);
            refresh();
          }}
        >
          {loading ? 'Loading tools…' : 'Browse MCP tools'}
        </Button>
        <Button type="button" variant="ghost" onClick={() => education.open('settings', 'mcp')}>
          Manage MCP servers
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error} Retry with Browse MCP tools.
        </p>
      )}
      {open && !error && !loading && (
        <div className="grid min-w-0 gap-3">
          <Label className="grid gap-1 text-xs">
            Find an MCP tool
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, server or description"
            />
          </Label>
          <p className="text-xs text-muted-foreground">
            {matches.length} matching tools{matches.length > 50 ? ' · Showing the first 50. Narrow your search.' : ''}
          </p>
          {matches.slice(0, 50).map(({ server, tool }) => {
            const base = mcpToolName(tool.name);
            const linked = projectTools.find(
              (entry) => 'mcp' in entry && entry.mcp.serverId === server.id && entry.mcp.toolName === tool.name,
            );
            const existing = [base, tool.name].find((name) => projectNames.has(name));
            const shared = (byName.get(base)?.length ?? 0) > 1;
            let name = base;
            if (shared || projectNames.has(base)) {
              let suffix = 2;
              do name = `${base}_${suffix++}`;
              while (projectNames.has(name) || byName.has(name));
            }
            return (
              <div key={`${server.id}/${tool.name}`} className="grid min-w-0 gap-2 rounded-lg border bg-card p-3">
                <p className="break-all text-xs text-muted-foreground">
                  {server.name} / {tool.name}
                </p>
                {linked ? (
                  <p className="break-words text-xs text-muted-foreground">
                    Already linked as <code>{linked.name}</code>. Importing a copy creates a separate project tool.
                  </p>
                ) : (
                  (existing || shared) && (
                    <p className="break-words text-xs text-amber-800 dark:text-amber-300">
                      <strong>Name conflict</strong> ·{' '}
                      {existing ? `Project tool “${existing}” already exists.` : `Multiple MCP tools use “${base}”.`}{' '}
                      Suggested name <code>{name}</code>
                    </p>
                  )
                )}
                <p className="break-words text-sm">{tool.description}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-self-start"
                  disabled={disabled}
                  onClick={() => {
                    if (
                      onChoose({
                        name,
                        description: tool.description,
                        inputSchema: tool.inputSchema,
                      })
                    )
                      setOpen(false);
                  }}
                >
                  Use {tool.name} definition
                </Button>
              </div>
            );
          })}
          {!servers.some((server) => server.tools.length) && (
            <p className="text-sm text-muted-foreground">
              No discovered tools yet. Register a server and discover its tools in App settings.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
