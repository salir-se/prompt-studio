import type { LocalProjectTool } from '../prompt-repo/project-definitions';
import { ExportSchemaButton } from '../schema-editor/ExportSchemaButton';

/** Reading or downloading a discovered schema never changes its MCP link. */
export function ToolInputSchema({
  tool,
  filename = `${tool.name}.schema.json`,
}: {
  tool: Pick<LocalProjectTool, 'name' | 'inputSchema'>;
  filename?: string;
}) {
  return (
    <details className="min-w-0 space-y-2 text-xs">
      <summary className="cursor-pointer font-medium">Input schema</summary>
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 [overflow-wrap:anywhere]">
        {JSON.stringify(tool.inputSchema, null, 2)}
      </pre>
      <ExportSchemaButton schema={tool.inputSchema} filename={filename} />
    </details>
  );
}
