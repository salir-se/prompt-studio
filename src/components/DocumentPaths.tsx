import { Copy, Ellipsis } from '@prompt-studio/ui/icons';
import { Popover } from '@prompt-studio/ui/popover';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { documentPaths } from '../prompt-repo/document-paths';
import { studioJson, type WorkspaceProject } from '../prompt-repo/prompt-repo-client';

function PathRow({ label, value }: { label: string; value: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success('Path copied');
    } catch {
      toast.error('Select the path and copy it manually.');
    }
  }
  return (
    <li className="flex items-center gap-3 py-2.5 last:pb-0">
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted-foreground">{label}</div>
        <code className="mt-1 block select-all text-xs [overflow-wrap:anywhere]">{value}</code>
      </div>
      <button
        type="button"
        className="shrink-0 rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label={`Copy ${label} path`}
        title="Copy path"
        onClick={() => void copy()}
      >
        <Copy aria-hidden="true" className="size-4" />
      </button>
    </li>
  );
}

export function DocumentPaths({ project, id }: { project: WorkspaceProject; id: string }) {
  const [local, setLocal] = useState<Record<string, string>>({});
  const [format, setFormat] = useState('project');
  const container = useRef<HTMLDivElement>(null);
  const document = project.documents.find((item) => item.id === id);
  if (!document) return null;
  const paths = documentPaths(project, document);
  const labels = [
    document.path.startsWith('skills/') ? 'Skill' : 'Prompt',
    document.designText === undefined ? 'Design (not saved yet)' : 'Design',
  ];
  async function load() {
    const query = new URLSearchParams({ projectId: project.projectId, revision: String(project.revision), id });
    try {
      const result = await studioJson<{ paths: Record<string, string> }>(`/__studio/prompt-repo/source-paths?${query}`);
      setLocal(result.paths);
      if (!Object.keys(result.paths).length) setFormat('project');
    } catch {
      setLocal({});
      setFormat('project');
    }
  }
  return (
    <div ref={container} className="shrink-0">
      <Popover.Root
        onOpenChange={(open) => {
          if (open) void load();
        }}
      >
        <Popover.Trigger
          type="button"
          title="Files on disk"
          aria-label="Files on disk"
          className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground data-popup-open:bg-muted"
        >
          <Ellipsis aria-hidden="true" className="size-4" />
        </Popover.Trigger>
        <Popover.Portal container={container}>
          <Popover.Positioner align="start" sideOffset={6} collisionPadding={12} className="z-[70]">
            <Popover.Popup className="max-h-[min(70dvh,var(--available-height))] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border bg-card p-4 text-foreground shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Popover.Title className="text-sm font-semibold">Files on disk</Popover.Title>
                <select
                  aria-label="Path format"
                  className="rounded-md border bg-background px-2 py-1 text-xs"
                  value={format}
                  onChange={(event) => setFormat(event.target.value)}
                >
                  <option value="project">Project (/)</option>
                  <option value="windows">Windows (\)</option>
                  {Object.keys(local).length > 0 && <option value="local">Local checkout</option>}
                </select>
              </div>
              <Popover.Description className="mt-2 text-xs text-muted-foreground">
                Studio saves edits in a separate working copy.
              </Popover.Description>
              <ul className="mt-3 divide-y border-t">
                {paths.map((path, index) => {
                  if (format === 'local' && !Object.hasOwn(local, path)) return null;
                  const value =
                    format === 'local' ? local[path] : format === 'windows' ? path.replaceAll('/', '\\') : path;
                  return <PathRow key={path} label={labels[index] ?? `Source ${index - 1}`} value={value} />;
                })}
              </ul>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
