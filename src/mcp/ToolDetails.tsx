import { buildToolDirectory } from '../catalog/tool-directory';
import type { LocalProjectTool, ProjectTool } from '../prompt-repo/project-definitions';
import { resolveLinkedTool } from './resolve-linked-tool';
import { useMcpCatalog } from './use-mcp-catalog';

function Definition({ title, tool }: { title: string; tool: LocalProjectTool }) {
  return (
    <section className="grid min-w-0 gap-2 rounded-lg border p-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="whitespace-pre-wrap text-sm">{tool.description}</p>
      <details>
        <summary className="cursor-pointer text-xs font-medium">Input schema</summary>
        <pre className="mt-2 whitespace-pre-wrap rounded-md bg-muted p-3 text-xs">
          {JSON.stringify(tool.inputSchema, null, 2)}
        </pre>
      </details>
    </section>
  );
}

export function ToolDetails({ name, projectTools }: { name: string; projectTools?: readonly ProjectTool[] }) {
  const { servers, byName, loading, error, refresh } = useMcpCatalog(!!projectTools);
  if (!projectTools) {
    const builtin = buildToolDirectory().find((entry) => entry.name === name);
    return builtin ? <p className="text-sm">{builtin.description}</p> : null;
  }
  const project = projectTools.find((tool) => tool.name === name);
  const link = project && 'mcp' in project ? project : undefined;
  const resolved = link && resolveLinkedTool(servers, link);
  const matches = link ? (resolved ? [resolved] : []) : (byName.get(name) ?? []);
  return (
    <>
      {!link && matches.length + Number(!!project) > 1 && (
        <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-xs leading-5">
          <h3 className="font-semibold">MCP name conflict</h3>
          Multiple definitions share this name. Choose the server and tool explicitly in Run or test setup.
        </div>
      )}
      {project && !('mcp' in project) && <Definition key={name} title="Project definition" tool={project} />}
      {matches.map(({ server, tool }) => (
        <Definition
          key={server.id + '/' + tool.name}
          title={`MCP · ${server.name}${tool.name === name ? '' : ' / ' + tool.name}`}
          tool={tool}
        />
      ))}
      {loading ? (
        <p role="status" className="text-xs">
          Checking the MCP catalog…
        </p>
      ) : error ? (
        <p role="alert" className="text-xs">
          Could not load the MCP catalog.{' '}
          <button type="button" className="underline" onClick={refresh}>
            Retry
          </button>
        </p>
      ) : link && !resolved ? (
        <p role="alert" className="break-words text-sm text-amber-800 dark:text-amber-300">
          Linked MCP tool “{link.mcp.toolName}” is unavailable. Check the server and discover its tools in App settings.
        </p>
      ) : !project && !matches.length ? (
        <p className="text-sm text-muted-foreground">
          No definition found in this project or its discovered MCP tools.
        </p>
      ) : null}
    </>
  );
}
