import { useInitialLink, useLinkParam } from '../hooks/studio-links';
import { Button } from '@prompt-studio/ui/button';
import { useState } from 'react';
import type { LinkedProjectTool, ProjectTool } from '../prompt-repo/project-definitions';
import { resolveLinkedTool } from './resolve-linked-tool';
import type { useMcpCatalog } from './use-mcp-catalog';

interface Props {
  entry: ProjectTool;
  catalog: ReturnType<typeof useMcpCatalog>;
  disabled: boolean;
  onLink: (link: LinkedProjectTool) => void;
}

export function McpDefinitionSummary({ entry, catalog }: Pick<Props, 'entry' | 'catalog'>) {
  const linked = 'mcp' in entry;
  const current = linked ? resolveLinkedTool(catalog.servers, entry) : undefined;
  const matches = catalog.byName.get(entry.name) ?? [];
  return (
    <>
      {linked ? (
        current ? (
          <div className="space-y-2 break-words">
            <p className="text-xs font-medium">
              Linked to MCP · {current.server.name} / {current.tool.name}
            </p>
            <p className="text-muted-foreground">{current.tool.description}</p>
          </div>
        ) : (
          <p className="break-words text-xs" role="status">
            {catalog.loading
              ? 'Checking MCP definition…'
              : `MCP definition unavailable · ${entry.mcp.toolName}. Discover tools on server ${entry.mcp.serverId} or choose another server.`}
          </p>
        )
      ) : (
        <>
          {matches.length > 0 && (
            <p className="break-words rounded-md bg-amber-100/70 px-2 py-1 text-xs text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
              <strong>Name conflict</strong> ·{' '}
              {matches.map(({ server, tool }) => `${server.name} / ${tool.name}`).join(', ')}
            </p>
          )}
          <p className="break-words text-muted-foreground">{entry.description}</p>
        </>
      )}
    </>
  );
}

export function McpDefinitionChoice({ entry, catalog, disabled, onLink }: Props) {
  const [choosing, setChoosing] = useState(useInitialLink('follow') === entry.name && !disabled);
  const linked = 'mcp' in entry;
  const alternatives = (catalog.byName.get(entry.name) ?? []).filter(
    ({ server, tool }) => !linked || server.id !== entry.mcp.serverId || tool.name !== entry.mcp.toolName,
  );
  useLinkParam('follow', choosing && alternatives.length ? entry.name : undefined);
  if (!alternatives.length) return null;
  return choosing ? (
    <div className="order-last w-full space-y-3 rounded-lg border p-3 text-xs">
      <p>
        {linked
          ? 'Change the linked server for this tool.'
          : 'This replaces the local description and schema. Prompts keep the same tool name.'}{' '}
        Studio follows updates when you rediscover tools. Run settings stay unchanged.
      </p>
      {alternatives.map(({ server, tool }) => (
        <div className="space-y-2 break-words" key={server.id + '/' + tool.name}>
          <strong>
            {server.name} / {tool.name}
          </strong>
          {alternatives.length > 1 && <p>{server.url}</p>}
          <p>{tool.description}</p>
          <details>
            <summary className="cursor-pointer">Input schema</summary>
            <pre className="whitespace-pre-wrap break-all">{JSON.stringify(tool.inputSchema, null, 2)}</pre>
          </details>
          <Button
            type="button"
            size="sm"
            disabled={disabled || catalog.loading}
            onClick={() => onLink({ name: entry.name, mcp: { serverId: server.id, toolName: tool.name } })}
          >
            {alternatives.length === 1 ? 'Confirm switch' : `Use ${server.name} / ${tool.name}`}
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => setChoosing(false)}>
        Cancel
      </Button>
    </div>
  ) : (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled || catalog.loading}
      onClick={() => setChoosing(true)}
    >
      {linked ? 'Change MCP source' : 'Follow MCP'}
    </Button>
  );
}
