import { Copy, Ellipsis } from '@prompt-studio/ui/icons';
import { Popover } from '@prompt-studio/ui/popover';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { documentPaths, sourcePrefix } from '../prompt-repo/document-paths';
import { studioJson, type WorkspaceProject } from '../prompt-repo/prompt-repo-client';

function PathRow({ label, value, status }: { label: string; value: string; status?: string }) {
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
        <div className="text-xs text-muted-foreground">
          {label}
          {status && <span className="font-medium"> · {status}</span>}
        </div>
        <code className="mt-1 block select-all text-xs [overflow-wrap:anywhere]">{value}</code>
      </div>
      {!status && (
        <button
          type="button"
          className="shrink-0 rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={`Copy ${label} path`}
          title="Copy path"
          onClick={() => void copy()}
        >
          <Copy aria-hidden="true" className="size-4" />
        </button>
      )}
    </li>
  );
}

export function DocumentPaths({ project, id }: { project: WorkspaceProject; id: string }) {
  const container = useRef<HTMLDivElement>(null);
  return (
    <div ref={container} className="shrink-0">
      <Popover.Root>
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
              <DocumentPathList project={project} id={id} />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

interface LocalPaths {
  paths: Record<string, string>;
  roots?: Record<string, string>;
}

type ListProps = { project: WorkspaceProject; id: string };

export function DocumentPathList(props: ListProps) {
  return <PathList key={JSON.stringify([props.project.projectId, props.project.revision, props.id])} {...props} />;
}

function PathList({ project, id }: ListProps) {
  const [local, setLocal] = useState<LocalPaths>({ paths: {} });
  const [format, setFormat] = useState('project');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    const query = new URLSearchParams({ projectId: project.projectId, revision: String(project.revision), id });
    void studioJson<LocalPaths>('/__studio/prompt-repo/source-paths?' + query)
      .then((result) => {
        if (current) setLocal(result);
      })
      .catch(() => {
        if (current) setError('Could not check local paths. Reopen Files on disk to retry.');
      });
    return () => {
      current = false;
    };
  }, [project.projectId, project.revision, id]);

  async function mapFolder(prefix: string, root: string | null) {
    setSaving(true);
    setError('');
    try {
      const result = await studioJson<LocalPaths>('/__studio/prompt-repo/source-root', {
        method: 'POST',
        body: JSON.stringify({ projectId: project.projectId, revision: project.revision, id, prefix, root }),
      });
      setLocal(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this source folder.');
    } finally {
      setSaving(false);
    }
  }
  const document = project.documents.find((item) => item.id === id);
  if (!document) return null;
  const paths = documentPaths(project, document);
  const prefixes = new Set(
    paths
      .slice(2)
      .map(sourcePrefix)
      .filter((prefix): prefix is string => !!prefix),
  );
  const labels = [
    document.path.startsWith('skills/') ? 'Skill' : 'Prompt',
    document.designText === undefined ? 'Design (not saved yet)' : 'Design',
  ];
  return (
    <>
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
          {local.roots && <option value="local">Local checkout</option>}
        </select>
      </div>
      <Popover.Description className="mt-2 text-xs text-muted-foreground">
        Studio saves edits in a separate working copy.
      </Popover.Description>
      <ul className="mt-3 divide-y border-t">
        {paths.map((path, index) => {
          const resolved = Object.hasOwn(local.paths, path) ? local.paths[path] : undefined;
          const prefix = index >= 2 && sourcePrefix(path);
          const missing =
            !project.refresh?.startup && prefix && local.roots && !Object.hasOwn(local.roots, prefix)
              ? 'Not mapped'
              : 'Unavailable';
          const value =
            format === 'local' ? (resolved ?? path) : format === 'windows' ? path.replaceAll('/', '\\') : path;
          return (
            <PathRow
              key={path}
              label={labels[index] ?? `Source ${index - 1}`}
              value={value}
              status={format === 'local' && !resolved ? missing : undefined}
            />
          );
        })}
      </ul>
      {format === 'local' && !project.refresh?.startup && local.roots && prefixes.size > 0 && (
        <details className="mt-4 border-t pt-3 text-xs">
          <summary className="cursor-pointer font-medium">Source folders</summary>
          <p className="mt-2 text-muted-foreground">
            Map a prefix to a Git checkout on this computer. This applies to all sources with that prefix in this
            project.
          </p>
          {[...prefixes].map((prefix) => {
            const root = local.roots && Object.hasOwn(local.roots, prefix) ? local.roots[prefix] : '';
            return (
              <SourceFolder
                key={JSON.stringify([prefix, root])}
                prefix={prefix}
                root={root}
                saving={saving}
                onSave={mapFolder}
              />
            );
          })}
        </details>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      )}
    </>
  );
}

function SourceFolder({
  prefix,
  root,
  saving,
  onSave,
}: {
  prefix: string;
  root: string;
  saving: boolean;
  onSave: (prefix: string, root: string | null) => Promise<void>;
}) {
  const [value, setValue] = useState(root);
  return (
    <div className="mt-3">
      <label className="grid gap-1">
        <code className="font-medium [overflow-wrap:anywhere]">{prefix}/</code>
        <input
          aria-label={'Checkout for ' + prefix}
          autoComplete="off"
          spellCheck={false}
          disabled={saving}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Absolute path to Git checkout"
          className="h-9 min-w-0 rounded-lg border bg-background px-2 text-sm"
        />
      </label>
      <div className="mt-1 flex justify-end gap-2">
        {root && (
          <button
            type="button"
            disabled={saving}
            aria-label={'Remove mapping for ' + prefix}
            onClick={() => void onSave(prefix, null)}
            className="p-2 hover:underline"
          >
            Remove
          </button>
        )}
        <button
          type="button"
          disabled={saving || !value.trim() || value === root}
          aria-label={'Map ' + prefix + ' folder'}
          onClick={() => void onSave(prefix, value)}
          className="rounded-md bg-primary px-3 py-1 text-primary-foreground disabled:opacity-50"
        >
          {root ? 'Update' : 'Map folder'}
        </button>
      </div>
    </div>
  );
}
