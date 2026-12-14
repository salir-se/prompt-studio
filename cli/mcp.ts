import { randomUUID } from 'node:crypto';
import { controlError } from '@prompt-studio/control-protocol';
import type { StudioMcpServer } from '../src/mcp/contracts';
import { ControlCallError, type ControlCallOptions } from './client';
import type { McpAction } from './commands';

function invalid(message: string): never {
  throw new ControlCallError(controlError('invalid_input', message));
}

function matchingServer(servers: StudioMcpServer[], name: string) {
  const matches = servers.filter((server) => server.name === name);
  if (matches.length > 1) invalid('Several servers have this name. Choose a unique name or discover by ID.');
  return matches[0];
}

/** MCP servers are managed by the standalone Studio, even when no editor is open. */
export async function manageMcpServers(
  action: McpAction,
  options: ControlCallOptions & { timeoutMs?: number },
  readStdin: () => Promise<string>,
) {
  async function request(body?: { action: 'save'; server: object } | { action: 'discover'; id: string }) {
    const signal = AbortSignal.timeout(options.timeoutMs ?? 30_000);
    let response: Response;
    try {
      response = await (options.fetchImpl ?? fetch)(`http://127.0.0.1:${options.port}/__studio/run/mcp-servers`, {
        method: body ? 'POST' : 'GET',
        headers: { 'x-studio-token': options.token, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
        signal,
      });
    } catch {
      const message = signal.aborted
        ? 'Studio did not respond in time.'
        : `Cannot reach Studio on port ${options.port}.`;
      throw new ControlCallError(
        controlError(signal.aborted ? 'timeout' : 'disconnected', message, { outcome: body ? 'unknown' : 'none' }),
      );
    }
    if (response.status === 401)
      throw new ControlCallError(controlError('unauthorized', 'Studio rejected the control token.'));
    // Never echo error bodies. A remote MCP endpoint can include authentication material in an error.
    if (!response.ok) {
      const message =
        body?.action === 'discover'
          ? 'Server registered, but discovery failed. Check the URL and bearer token, then retry mcp discover.'
          : body
            ? 'Could not save the MCP server. Check the name, HTTPS or localhost URL and bearer token.'
            : 'Cannot load MCP settings. Start the standalone Studio application.';
      throw new ControlCallError(controlError('command_failed', message));
    }
    const result = (await response.json().catch(() => null)) as { servers?: StudioMcpServer[] } | null;
    if (!Array.isArray(result?.servers))
      throw new ControlCallError(
        controlError('internal', 'Expected MCP settings from the standalone Studio application.'),
      );
    return result.servers;
  }
  let servers = await request();
  if (action.action !== 'list') {
    let id: string;
    if (action.action === 'register') {
      const existing = matchingServer(servers, action.name);
      if (!URL.canParse(action.url)) invalid('Enter a valid MCP URL.');
      if (existing && existing.url !== new URL(action.url).href)
        invalid('This server name already uses another URL. Choose a different name or edit it in App settings.');
      id = existing?.id ?? randomUUID();
      let apiKey: string | undefined;
      if (action.stdin || action.bearerEnv) {
        apiKey = (action.stdin ? await readStdin() : process.env[action.bearerEnv!])?.trim();
        if (!apiKey) invalid('The supplied MCP bearer token is empty.');
      }
      await request({ action: 'save', server: { id, name: action.name, url: action.url, apiKey } });
    } else {
      const server = servers.find((item) => item.id === action.server) ?? matchingServer(servers, action.server);
      if (!server) invalid('Unknown MCP server. Use mcp list to find its ID.');
      id = server.id;
    }
    servers = (await request({ action: 'discover', id })).filter((server) => server.id === id);
  }
  return servers.map(({ id, name, url, tools, credentialAvailable }) => ({
    id,
    name,
    url,
    credentialAvailable,
    toolCount: tools.length,
  }));
}
