import { useEffect, useMemo, useReducer, useState } from 'react';
import { studioJson } from '../prompt-repo/prompt-repo-client';
import { RUN_SETTINGS_CHANGED } from '../run/run-settings-events';
import type { StudioMcpServer, StudioMcpTool } from './contracts';
import { mcpToolName } from './mcp-tool-name';

type CatalogTool = { server: StudioMcpServer; tool: StudioMcpTool };

// Both the original MCP name and its provider-safe alias can be project tool names.
function indexTools(servers: StudioMcpServer[]) {
  const byName = new Map<string, CatalogTool[]>();
  for (const server of servers) {
    for (const tool of server.tools) {
      for (const name of new Set([tool.name, mcpToolName(tool.name)])) {
        const entries = byName.get(name) ?? [];
        entries.push({ server, tool });
        byName.set(name, entries);
      }
    }
  }
  return byName;
}

/** Read the local discovery cache. Opening a panel never calls an MCP server. */
export function useMcpCatalog(enabled: boolean) {
  const [servers, setServers] = useState<StudioMcpServer[]>([]);
  const [attempt, refresh] = useReducer((value: number) => value + 1, 0);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoading(true);
    setError('');
    void studioJson<{ servers: StudioMcpServer[] }>('/__studio/run/mcp-servers')
      .then(({ servers }) => {
        if (active) setServers(servers);
      })
      .catch(() => {
        if (!active) return;
        setServers([]);
        setError('Could not check MCP tool names.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    window.addEventListener(RUN_SETTINGS_CHANGED, refresh);
    return () => {
      active = false;
      window.removeEventListener(RUN_SETTINGS_CHANGED, refresh);
    };
  }, [enabled, attempt]);
  const byName = useMemo(() => indexTools(servers), [servers]);
  return { servers, byName, loading, error, refresh };
}
