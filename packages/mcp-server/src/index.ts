import { timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { memorySkillFiles, SkillsExtension } from '@modelcontextprotocol/server/ext/skills';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { version } from '../../../package.json';
import skill from '../../../examples/prompt-studio/skills/prompt-studio/SKILL.md' with { type: 'text' };
import { type CallContext, resolveContext, type StudioCaller, StudioConnection } from './client';
import { registerEditorResources } from './editor-resources';
import { LIST_TARGETS_COMMAND, toolExecutor, TOOLS } from './tools';

const USAGE = `Usage: prompt-studio-mcp [--stdio] [--help]

Connect an MCP client to the open Prompt Studio editor.

  --stdio     Use stdio for a local MCP client (also MCP_TRANSPORT=stdio).
  -h, --help  Print this help and exit.

The default transport is Streamable HTTP at http://127.0.0.1:5274/mcp.
Set PROMPT_STUDIO_MCP_HOST and PROMPT_STUDIO_MCP_PORT to change the listener.

PROMPT_STUDIO_PORT identifies the editor port (default: 5273).
Set PROMPT_STUDIO_CONTROL_TOKEN or use the per-launch token file in the system
temporary directory. HTTP clients send that token as an Authorization bearer token.`;

/**
 * The prompt-studio MCP server (task #20; ADR-236; docs/remote-control.md) — REMOTE/HTTP BY DEFAULT: a Streamable HTTP
 * endpoint (POST/GET/DELETE /mcp, stateless — every request is self-contained) so an LLM client
 * can point at a URL instead of launching a subprocess; `--stdio` (or MCP_TRANSPORT=stdio)
 * keeps the original stdio mode for local use.
 *
 * AUTH: the endpoint demands `Authorization: Bearer <control token>` — the same token the CLI
 * uses (PROMPT_STUDIO_CONTROL_TOKEN env or the studio's per-boot token file; timing-safe
 * compare). Without it anyone who could reach the port could drive the open editor.
 *
 *   PROMPT_STUDIO_MCP_HOST (default 127.0.0.1)   PROMPT_STUDIO_MCP_PORT (default 5274)
 *   claude mcp add --transport http prompt-studio http://<host>:5274/mcp \
 *     --header "Authorization: Bearer <token>"
 */

/** Loose registerTool binding — the tool table's generic input shapes trip TS2589 otherwise. */
type RegisterTool = (
  name: string,
  config: { title: string; description: string; inputSchema: unknown },
  handler: (input: Record<string, unknown>) => Promise<{ content: Array<{ type: 'text'; text: string }> }>,
) => void;

/** Port + token, and optionally the Studio connection to use (tests; one shared connection per process). */
export interface McpContext extends CallContext {
  readonly studio?: StudioCaller;
}

/** One lazy, reconnecting Studio connection per context — shared by every stateless HTTP request. */
const connections = new WeakMap<McpContext, StudioCaller>();
function studioFor(context: McpContext): StudioCaller {
  if (context.studio !== undefined) return context.studio;
  let studio = connections.get(context);
  if (studio === undefined) {
    studio = new StudioConnection(context);
    connections.set(context, studio);
  }
  return studio;
}

function registerTools(server: McpServer, context: McpContext): void {
  const register = server.registerTool.bind(server) as unknown as RegisterTool;
  for (const tool of TOOLS) {
    register(
      tool.name,
      { title: tool.title, description: tool.description, inputSchema: tool.inputSchema },
      toolExecutor(tool, (command, args, browserId) =>
        command === LIST_TARGETS_COMMAND
          ? studioFor(context).listTargets()
          : studioFor(context).call(command, args, browserId),
      ),
    );
  }
}

// Embed the same bytes in source, npm and Docker builds. Share the immutable catalog across HTTP requests.
const skills = await SkillsExtension.load(memorySkillFiles({ 'prompt-studio/SKILL.md': skill }), { strict: true });

function buildServer(context: McpContext, subscriptions?: 'legacy' | 'modern'): McpServer {
  const server = new McpServer(
    { name: 'prompt-studio', version },
    {
      instructions:
        'When reviewing a prompt, check list_targets and list_documents for unresolvedComments. Read studio://editor/{browserId}/reviews and subscribe when available. Keep edits within the scope authorized by the user. Check the current quote before proposing an edit. Editing a highlighted passage resolves its open comment and appends a changes report. Check replies with read_annotation and reopen with update_annotation if more work is needed.',
      maxToolInputElements: 10_000,
      ...(subscriptions ? { capabilities: { resources: { subscribe: true } } } : {}),
    },
  );
  skills.attach(server);
  registerTools(server, context);
  registerEditorResources(server, () => studioFor(context), subscriptions);
  return server;
}

function bearerOk(req: IncomingMessage, expected: string): boolean {
  const header = req.headers.authorization;
  if (header === undefined || !header.startsWith('Bearer ')) return false;
  const provided = Buffer.from(header.slice(7));
  const wanted = Buffer.from(expected);
  return provided.length === wanted.length && timingSafeEqual(provided, wanted);
}

async function serveHttp(context: McpContext): Promise<void> {
  const host = process.env.PROMPT_STUDIO_MCP_HOST ?? '127.0.0.1';
  const port = Number(process.env.PROMPT_STUDIO_MCP_PORT ?? 5274);
  const handle = toNodeHandler(
    createMcpHandler(() => buildServer(context), {
      // Match Studio's 2 MiB encoded control-command budget, with MCP envelope headroom.
      maxRequestBodySize: 2 * 1024 * 1024 + 4096,
    }),
  );
  const server = createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (url.pathname !== '/mcp') {
        res.writeHead(404).end();
        return;
      }
      if (!bearerOk(req, context.token)) {
        res.writeHead(401, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'Unauthorized.' }));
        return;
      }
      try {
        await handle(req, res);
      } catch (error) {
        console.error('[prompt-studio-mcp]', error instanceof Error ? error.message : error);
        if (!res.headersSent) res.writeHead(500).end();
      }
    })();
  });
  server.listen(port, host, () => {
    console.error(`prompt-studio MCP (http) listening on http://${host}:${port}/mcp`); // stderr: stdout unused here too
  });
}

/** Starts the MCP server: stdio with `--stdio` or MCP_TRANSPORT=stdio, otherwise Streamable HTTP. */
export async function runMcpServer(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(USAGE);
    return;
  }
  const context = await resolveContext();
  if (args.includes('--stdio') || process.env.MCP_TRANSPORT === 'stdio') {
    serveStdio(({ era }) => buildServer(context, era), { maxSubscriptions: 128 });
  } else {
    await serveHttp(context);
  }
}

// Direct runs: the source entry, or the bundled `mcp/main.js` in the Docker image. The npm launcher calls
// `runMcpServer()` itself.
const entry = process.argv[1]?.replace(/\\/g, '/') ?? '';
const isEntryPoint = ['src/index.ts', 'src/index.js', 'mcp/main.js'].some((suffix) => entry.endsWith(suffix));
if (isEntryPoint) {
  void runMcpServer().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}

export { bearerOk, buildServer, serveHttp };
