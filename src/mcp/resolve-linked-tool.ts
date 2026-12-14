import type { LinkedProjectTool } from '../prompt-repo/project-definitions';
import type { StudioMcpServer } from './contracts';

/** Project aliases are editable. Only the original server and raw tool name identify a link. */
export function resolveLinkedTool(servers: readonly StudioMcpServer[], entry: LinkedProjectTool) {
  const server = servers.find(({ id }) => id === entry.mcp.serverId);
  const tool = server?.tools.find(({ name }) => name === entry.mcp.toolName);
  return server && tool ? { server, tool } : undefined;
}
